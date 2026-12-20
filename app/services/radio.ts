import { tracked } from "@glimmer/tracking";
import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";
import { waitForPromise } from "@ember/test-waiters";

import { PARAMS } from "#utils/params.ts";
import { mixOf, type Song, songOf } from "#utils/youtube.ts";

import type BlocklistService from "#services/blocklist.ts";
import type DislikesService from "#services/dislikes.ts";
import type UrlStateService from "#services/url-state.ts";
import type { ZoundhubArtist } from "#utils/zoundhub.ts";

export interface Match {
  song: Song | undefined;

  /**
   * The artist on the Zoundhub list, at any rating.
   */
  artist: ZoundhubArtist | undefined;
}

/**
 * The radio: a YouTube mix in the embedded player, minus the songs that the block list has.
 *
 * - Before a song plays, the radio looks up its artist.
 *   A blocked song goes to the dislikes, and the player moves to the next song.
 * - At the end of a mix, a new mix starts from the last song that played.
 */
export default class RadioService extends Service {
  @service declare blocklist: BlocklistService;
  @service declare dislikes: DislikesService;
  @service("url-state") declare urlState: UrlStateService;

  @tracked player: YT.Player | undefined;
  @tracked playlist: readonly string[] = [];
  @tracked index = -1;

  /**
   * Videos whose owners do not allow the embedded player.
   */
  unplayable = trackedSet<string>();

  #matches = new Map<string, Promise<Match>>();
  #lastPlayed: string | undefined;

  get seed(): string | undefined {
    return this.urlState.param(PARAMS.seed);
  }

  get current(): string | undefined {
    return this.playlist[this.index];
  }

  get upNext(): readonly string[] {
    return this.playlist.slice(this.index + 1);
  }

  /**
   * Starts a new radio from a song.
   */
  start = (id: string) => {
    this.urlState.update({ [PARAMS.seed]: id });
    this.#lastPlayed = id;
    this.player?.loadPlaylist({ list: mixOf(id), listType: "playlist" });
  };

  skip = () => {
    if (!this.player) return;

    if (this.index < this.playlist.length - 1) {
      this.player.nextVideo();
    } else {
      this.#nextMix();
    }
  };

  playAt = (index: number) => {
    this.player?.playVideoAt(index);
  };

  match(id: string): Promise<Match> {
    let match = this.#matches.get(id);

    if (!match) {
      match = songOf(id).then(async (song) => ({
        song,
        artist: song ? await this.blocklist.listedArtist(song) : undefined,
      }));
      match.catch(() => this.#matches.delete(id));
      this.#matches.set(id, match);
    }

    return match;
  }

  attach(player: YT.Player) {
    this.player = player;
    this.#read(player);
  }

  detach() {
    this.player = undefined;
  }

  onStateChange = (event: YT.OnStateChangeEvent) => {
    this.#read(event.target);

    switch (event.data) {
      /**
       * The next song is loaded, but has not started.
       * This is the time to skip it, before any sound.
       */
      case YT.PlayerState.UNSTARTED:
      case YT.PlayerState.PLAYING:
        void waitForPromise(this.#check(this.index));

        break;
      case YT.PlayerState.ENDED:
        if (this.index >= this.playlist.length - 1) this.#nextMix();

        break;
    }
  };

  /**
   * Error codes: https://developers.google.com/youtube/iframe_api_reference#onError
   *
   * 101 and 150 mean that the owner does not allow other sites to play the video.
   */
  onError = (_event: YT.OnErrorEvent) => {
    const id = this.current;

    if (id) this.unplayable.add(id);

    this.skip();
  };

  #read(player: YT.Player) {
    const playlist = player.getPlaylist() ?? [];
    const index = player.getPlaylistIndex();

    if (playlist.join() !== this.playlist.join()) {
      this.playlist = playlist;

      /**
       * Look up the whole mix at once, so each check before a song is fast.
       */
      for (const id of playlist) void this.match(id);
    }

    if (index !== this.index) this.index = index;
  }

  async #check(index: number) {
    const id = this.playlist[index];

    if (!id) return;

    const { song, artist } = await this.match(id);

    /**
     * The player moved on while the lookup ran.
     */
    if (this.index !== index) return;

    if (song && artist && this.blocklist.blocks(artist)) {
      this.dislikes.add(song, artist);
      this.skip();

      return;
    }

    this.#lastPlayed = id;
  }

  #nextMix() {
    const from = this.#lastPlayed ?? this.seed;

    if (!from || !this.player) return;

    /**
     * The first song of a mix is the song that it starts from, which already played.
     */
    this.player.loadPlaylist({ list: mixOf(from), listType: "playlist", index: 1 });
  }
}
