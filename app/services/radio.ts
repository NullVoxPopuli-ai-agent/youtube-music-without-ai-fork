import { tracked } from "@glimmer/tracking";
import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";
import { waitForPromise } from "@ember/test-waiters";

import { PARAMS } from "#utils/params.ts";
import { mixOf, type Song, songOf } from "#utils/youtube.ts";

import type BlocklistService from "#services/blocklist.ts";
import type RatingsService from "#services/ratings.ts";
import type SkipsService from "#services/skips.ts";
import type UrlStateService from "#services/url-state.ts";
import type { ZoundhubArtist } from "#utils/zoundhub.ts";

const RESTART_AFTER_SECONDS = 3;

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
 *   A blocked song goes to the skip history, and the player moves to the next song.
 *   A song that the user disliked is skipped too.
 * - At the end of a mix, a new mix starts from the last song that played.
 */
export default class RadioService extends Service {
  @service declare blocklist: BlocklistService;
  @service declare skips: SkipsService;
  @service declare ratings: RatingsService;
  @service("url-state") declare urlState: UrlStateService;

  @tracked player: YT.Player | undefined;
  @tracked playlist: readonly string[] = [];
  @tracked index = -1;

  /**
   * The state of the player, from its last state change.
   */
  @tracked state: YT.PlayerState | undefined;

  /**
   * Videos whose owners do not allow the embedded player.
   */
  unplayable = trackedSet<string>();

  /**
   * A match is good for one list. A newer list from `checkForUpdate` looks the artists up again.
   */
  #matches = new Map<string, { list: unknown; match: Promise<Match> }>();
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

  get playing(): boolean {
    /**
     * The `YT` global exists only after the YouTube API loads, and the first state comes after that.
     */
    if (this.state === undefined) return false;

    return this.state === YT.PlayerState.PLAYING || this.state === YT.PlayerState.BUFFERING;
  }

  /**
   * Starts a new radio from a song.
   */
  /**
   * What the player starts with: a playlist or an album, or else the radio mix of the seed.
   */
  get list(): string | undefined {
    const list = this.urlState.param(PARAMS.list);

    if (list) return list;

    return this.seed ? mixOf(this.seed) : undefined;
  }

  /**
   * Plays a playlist or an album from the start. The radio still skips blocked songs in it,
   * and a radio mix follows at its end.
   */
  playList = (list: string) => {
    this.urlState.update({ [PARAMS.list]: list, [PARAMS.seed]: null });
    this.player?.loadPlaylist({ list, listType: "playlist" });
  };

  start = (id: string) => {
    this.urlState.update({ [PARAMS.seed]: id, [PARAMS.list]: null });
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

  togglePlay = () => {
    if (!this.player) return;

    if (this.playing) {
      this.player.pauseVideo();
    } else {
      this.player.playVideo();
    }
  };

  /**
   * As in other players: a song that played for a few seconds starts again,
   * and else the song before it plays.
   * Blocked and disliked songs are not "before it", because the radio skipped them.
   */
  previous = async () => {
    if (!this.player) return;

    if (this.player.getCurrentTime() > RESTART_AFTER_SECONDS) {
      this.player.seekTo(0, true);

      return;
    }

    for (let index = this.index - 1; index >= 0; index--) {
      const id = this.playlist[index];

      if (!id || this.unplayable.has(id)) continue;

      const match = await this.match(id).catch(() => undefined);

      if (match?.artist && this.blocklist.blocks(match.artist)) continue;
      if (this.ratings.known(id) === "dislike") continue;

      this.playAt(index);

      return;
    }

    this.player.seekTo(0, true);
  };

  seek = (seconds: number) => {
    this.player?.seekTo(seconds, true);
  };

  playAt = (index: number) => {
    this.player?.playVideoAt(index);
  };

  match(id: string): Promise<Match> {
    const list = this.blocklist.list;
    const cached = this.#matches.get(id);

    if (cached?.list === list) return cached.match;

    const match = songOf(id).then(async (song) => ({
      song,
      artist: song ? await this.blocklist.listedArtist(song) : undefined,
    }));

    match.catch(() => this.#matches.delete(id));
    this.#matches.set(id, { list, match });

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
    this.state = event.data;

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
      this.skips.add(song, artist);
      this.skip();

      return;
    }

    if (this.ratings.known(id) === "dislike") {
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
