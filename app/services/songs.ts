import { trackedMap, trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { isMix, type Video } from "#utils/google.ts";
import { ListReader } from "#utils/list-reader.ts";
import { VideoBatch } from "#utils/video-batch.ts";
import { isSongVersion, type Song, songOf, WIDE } from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";

/**
 * Song lookups that run at once. The songs next in the queue go first.
 */
const LOOKUPS_AT_ONCE = 4;

/**
 * What the app knows about each song, and the songs of each list.
 *
 * Albums, playlists and song details come from the YouTube Data API, with the sign-in token.
 * An album or a playlist waits for a sign-in. Song details come from oEmbed without a token.
 * The Data API cannot read mixes, so a hidden second player reads those (`ListReader`).
 *
 * No render starts a lookup. The rows read what is here.
 */
export default class SongsService extends Service {
  @service declare account: AccountService;

  mixReader = new ListReader();

  #videos = new VideoBatch((ids) => this.account.videos(ids));

  /**
   * What the rows show for each video: from search results, the library, or a lookup.
   */
  #songs = trackedMap<string, Song>();

  /**
   * Width divided by height of each video, so a vertical video gets a tall player.
   */
  #aspects = trackedMap<string, number>();

  /**
   * Videos that YouTube marks as Made for Kids. YouTube asks an app to check this before it plays
   * a video, and to turn off tracking for these. The radio skips them, so there is none.
   */
  #kids = trackedSet<string>();

  /**
   * Length in seconds, from the Data API.
   */
  #durations = trackedMap<string, number>();

  /**
   * `full`: from the Data API. After a sign-in, a lookup from oEmbed runs again.
   */
  #lookups = new Map<string, { full: boolean; video: Promise<Video | undefined> }>();
  #waiting: string[] = [];
  #running = 0;

  get(id: string): Song | undefined {
    return this.#songs.get(id);
  }

  aspectOf(id: string): number | undefined {
    return this.#aspects.get(id);
  }

  durationOf(id: string): number | undefined {
    return this.#durations.get(id);
  }

  /**
   * Whether the app knows that the video is Made for Kids.
   */
  isMadeForKids(id: string): boolean {
    return this.#kids.has(id);
  }

  /**
   * Asks YouTube first, when the app does not know yet. Without a sign-in, it cannot ask.
   */
  async checkMadeForKids(id: string): Promise<boolean> {
    if (this.account.liveToken) await this.#videoOf(id);

    return this.isMadeForKids(id);
  }

  /**
   * Looks up songs that a tile lists, after the songs of the queue. For a click or a loaded list.
   */
  describe(ids: readonly string[]) {
    this.#queueLookups(ids, false);
  }

  /**
   * Looks up the songs of the queue from the one that plays, in place of the songs that waited.
   */
  describeFirst(ids: readonly string[]) {
    this.#queueLookups(ids, true);
  }

  /**
   * Songs that a search or the library already described, so no lookup is needed.
   */
  know(songs: readonly Song[]) {
    for (const song of songs) {
      if (!this.#songs.has(song.id)) this.#songs.set(song.id, song);
    }
  }

  /**
   * The shape of the player for a video: from the Data API, or else square for a song version,
   * whose video is its square cover, and 16:9 for anything else.
   */
  async lookupAspect(id: string) {
    if (this.#aspects.has(id)) return;

    const video = await this.#videoOf(id);
    const song = video?.song ?? this.#songs.get(id);

    this.#aspects.set(id, video?.aspect ?? (song && isSongVersion(song) ? 1 : WIDE));
  }

  /**
   * With a sign-in, the Data API answers 50 songs in one call, so all lookups start now.
   * Without it, oEmbed answers one song a call: the lookups run in order, a few at a time,
   * so that the next songs come first and the page does not take 50 answers at once.
   */
  #queueLookups(ids: readonly string[], replace: boolean) {
    if (this.account.liveToken) {
      for (const id of ids) {
        void this.lookup(id);

        /**
         * A song from a playlist or a search has its title, but not whether it is Made for Kids.
         */
        if (replace) void this.#videoOf(id);
      }

      return;
    }

    if (replace) this.#waiting = [];

    const waiting = new Set(this.#waiting);

    for (const id of ids) {
      if (this.#songs.has(id) || this.#lookups.has(id) || waiting.has(id)) continue;

      waiting.add(id);
      this.#waiting.push(id);
    }

    for (let i = this.#running; i < LOOKUPS_AT_ONCE; i++) void this.#nextLookup();
  }

  async #nextLookup() {
    const id = this.#waiting.shift();

    if (!id) return;

    this.#running++;

    try {
      await this.lookup(id);
    } finally {
      this.#running--;
      void this.#nextLookup();
    }
  }

  /**
   * The details of one song, from the store or from a lookup.
   */
  async lookup(id: string): Promise<Song | undefined> {
    const known = this.#songs.get(id);

    if (known) return known;

    const song = (await this.#videoOf(id))?.song;

    if (song) this.#songs.set(id, song);

    return song;
  }

  /**
   * One video from the Data API, 50 to a call, or from oEmbed without a sign-in.
   * oEmbed does not give the shape.
   */
  async #videoOf(id: string): Promise<Video | undefined> {
    const full = this.account.liveToken !== undefined;
    let lookup = this.#lookups.get(id);

    if (!lookup || (full && !lookup.full)) {
      const fromOEmbed = () =>
        songOf(id).then((song) =>
          song
            ? { song, aspect: undefined, madeForKids: undefined, duration: undefined }
            : undefined,
        );

      lookup = { full, video: full ? this.#videos.get(id).catch(fromOEmbed) : fromOEmbed() };
      this.#lookups.set(id, lookup);
    }

    try {
      const video = await lookup.video;

      if (video?.aspect && !this.#aspects.has(id)) this.#aspects.set(id, video.aspect);
      if (video?.madeForKids) this.#kids.add(id);
      if (video?.duration && !this.#durations.has(id)) this.#durations.set(id, video.duration);

      return video;
    } catch {
      this.#lookups.delete(id);

      return undefined;
    }
  }

  /**
   * The songs of a list. An album or a playlist comes from the Data API, with its song details.
   */
  async readList(list: string): Promise<string[]> {
    if (isMix(list)) return this.mixReader.read(list);

    const songs = await this.account.playlistSongs(list);

    this.know(songs);

    return songs.map((song) => song.id);
  }
}
