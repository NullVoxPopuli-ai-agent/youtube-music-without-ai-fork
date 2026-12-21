import { tracked } from "@glimmer/tracking";
import { trackedMap, trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";
import { waitForPromise } from "@ember/test-waiters";

import { isMix, type Video } from "#utils/google.ts";
import { ListReader } from "#utils/list-reader.ts";
import { PARAMS } from "#utils/params.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import { VideoBatch } from "#utils/video-batch.ts";
import { isSongVersion, mixOf, type Song, songOf, WIDE } from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";
import type BlocklistService from "#services/blocklist.ts";
import type HistoryService from "#services/history.ts";
import type RatingsService from "#services/ratings.ts";
import type SkipsService from "#services/skips.ts";
import type UrlStateService from "#services/url-state.ts";
import type VersionsService from "#services/versions.ts";
import type { ListedArtist } from "#utils/ammit.ts";

const RESTART_AFTER_SECONDS = 3;
const AUTOPLAY_KEY = "radio-filter/autoplay";
const SONGS_ONLY_KEY = "radio-filter/songs-only";
const PROGRESS_KEY = "radio-filter/progress";

interface Progress {
  id: string;
  time: number;
}

/**
 * How often the shown time follows the player while it plays: often enough for the line of
 * synced lyrics to change within a quarter second. The IFrame API has no event for the time.
 */
const CLOCK_MS = 250;

/**
 * Song lookups that run at once. The songs next in the queue go first.
 */
const LOOKUPS_AT_ONCE = 4;

/**
 * The radio: YouTube's embedded player, minus the songs that the block list has.
 *
 * The radio keeps its own queue and gives the player one song at a time.
 * Albums, playlists and song details come from the YouTube Data API, with the sign-in token.
 * An album or a playlist waits for a sign-in. Song details come from oEmbed without a token.
 * The Data API cannot read mixes, so a hidden second player reads those (`ListReader`).
 *
 * - Before a song plays, the radio looks up its artist. A blocked song goes to the skip history,
 *   and the radio moves on. A song that the user disliked is skipped too.
 * - A radio from a song plays that song, then YouTube's mix for it.
 * - With autoplay on, a new mix starts at the end of the queue, from the last song that played.
 *
 * All the work here starts from a click or from an event of a player, never from a render.
 */
export default class RadioService extends Service {
  @service declare account: AccountService;
  @service declare blocklist: BlocklistService;
  @service declare history: HistoryService;
  @service declare skips: SkipsService;
  @service declare ratings: RatingsService;
  @service declare versions: VersionsService;
  @service("url-state") declare urlState: UrlStateService;

  mixReader = new ListReader();

  #videos = new VideoBatch((ids) => this.account.videos(ids));

  @tracked player: YT.Player | undefined;
  @tracked queue: readonly string[] = [];
  @tracked index = -1;

  /**
   * The state of the player, from its last state change.
   */
  @tracked state: YT.PlayerState | undefined;

  /**
   * The time of the song that plays, in seconds.
   */
  @tracked time = 0;
  @tracked duration = 0;

  /**
   * At the end of the queue, a new mix starts. Off, the music stops there.
   */
  @tracked autoplay = readStored<boolean>(AUTOPLAY_KEY) ?? true;

  /**
   * Song versions over music videos: the radio passes over videos while songs are left.
   */
  @tracked songsOnly = readStored<boolean>(SONGS_ONLY_KEY) ?? true;

  /**
   * A list that the hidden player reads, for the "Loading…" of Up next.
   */
  @tracked reading: Promise<unknown> | undefined;

  /**
   * What the rows show for each video: from search results, the library, or a lookup.
   */
  songs = trackedMap<string, Song>();

  /**
   * Width divided by height of each video, so a vertical video gets a tall player.
   */
  aspects = trackedMap<string, number>();

  /**
   * Videos whose owners do not allow the embedded player.
   */
  unplayable = trackedSet<string>();

  #lookups = new Map<string, Promise<Video | undefined>>();
  #waiting: string[] = [];
  #running = 0;

  #lastPlayed: string | undefined;
  #lastRecorded: string | undefined;

  /**
   * Where a song was before a reload.
   */
  #resume: Progress | undefined;

  /**
   * After a page load, the first song waits for Play: a reload must not start music.
   */
  #cueFirst = false;
  #clock: ReturnType<typeof setInterval> | undefined;

  /**
   * Each new queue gets a number, so a list that arrives late does not change a newer queue.
   */
  #generation = 0;

  /**
   * Each move to another song gets a number, so an older move that waits on a lookup stops.
   */
  #step = 0;

  get seed(): string | undefined {
    return this.urlState.param(PARAMS.seed);
  }

  get list(): string | undefined {
    return this.urlState.param(PARAMS.list);
  }

  get current(): string | undefined {
    return this.queue[this.index];
  }

  get upNext(): readonly string[] {
    return this.queue.slice(this.index + 1);
  }

  get playing(): boolean {
    /**
     * The `YT` global exists only after the YouTube API loads, and the first state comes after that.
     */
    if (this.state === undefined) return false;

    return this.state === YT.PlayerState.PLAYING || this.state === YT.PlayerState.BUFFERING;
  }

  /**
   * The artist of a video on the Ammit list, once the video is known.
   */
  artistOf(id: string): ListedArtist | undefined {
    const song = this.songs.get(id);

    return song ? this.blocklist.find(song) : undefined;
  }

  /**
   * Whether the radio skips this video: by the Ammit list, or by a thumbs down.
   */
  isSkipped(id: string): boolean {
    const song = this.songs.get(id);

    return (
      (song ? this.blocklist.blockedArtistOf(song) !== undefined : false) ||
      this.ratings.known(id) === "dislike"
    );
  }

  /**
   * Looks up songs that a tile lists, after the songs of the queue. For a click or a loaded list.
   */
  describe(ids: readonly string[]) {
    this.#queueLookups(ids, false);
  }

  /**
   * Songs that a search or the library already described, so no lookup is needed.
   */
  know(songs: readonly Song[]) {
    for (const song of songs) {
      if (!this.songs.has(song.id)) this.songs.set(song.id, song);
    }
  }

  /**
   * Starts a radio from a song: that song now, then YouTube's mix for it.
   */
  start = (id: string) => {
    this.#cueFirst = false;
    this.urlState.update({ [PARAMS.seed]: id, [PARAMS.list]: null });
    void waitForPromise(this.#startPreferringSong(id, ++this.#step));
  };

  /**
   * Plays a playlist or an album from the start.
   */
  playList = (list: string) => {
    this.#cueFirst = false;
    this.urlState.update({ [PARAMS.list]: list, [PARAMS.seed]: null });
    this.#startList(list);
  };

  setSongsOnly = (on: boolean) => {
    this.songsOnly = on;
    writeStored(SONGS_ONLY_KEY, on);
  };

  setAutoplay = (on: boolean) => {
    this.autoplay = on;
    writeStored(AUTOPLAY_KEY, on);
  };

  skip = () => {
    this.#cueFirst = false;
    this.#advance(this.index + 1);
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
   * and else the song before it plays. Skipped songs are not "before it".
   */
  previous = () => {
    if (!this.player) return;

    if (this.player.getCurrentTime() > RESTART_AFTER_SECONDS) {
      this.seek(0);

      return;
    }

    for (let index = this.index - 1; index >= 0; index--) {
      const id = this.queue[index];

      if (!id || this.unplayable.has(id) || this.isSkipped(id)) continue;

      this.playAt(index);

      return;
    }

    this.seek(0);
  };

  seek = (seconds: number) => {
    this.player?.seekTo(seconds, true);
    this.time = seconds;
  };

  playAt = (index: number) => {
    this.#cueFirst = false;
    this.#step++;
    this.#play(index);
  };

  /**
   * Plays a song now, and then the queue goes on. A song that is already next in the queue
   * plays from there. With nothing playing, a radio starts from it, so the music goes on.
   */
  playNow = (id: string) => {
    if (!this.player || this.queue.length === 0) {
      this.start(id);

      return;
    }

    const at = this.queue.indexOf(id, this.index + 1);

    if (at >= 0) {
      this.playAt(at);

      return;
    }

    const next = this.index + 1;

    this.queue = this.queue.slice(0, next).concat([id], this.queue.slice(next));
    this.playAt(next);
  };

  /**
   * Puts another video in the place of the one that plays, at the same time.
   * For the Song and Video versions of one song.
   */
  replaceCurrent(id: string) {
    const at = this.index;

    if (at < 0 || !this.player) return;

    const time = this.player.getCurrentTime();
    const queue = this.queue.slice();

    queue[at] = id;
    this.queue = queue;
    this.#lookUp([id]);
    void this.#loadAspect(id);
    this.player.loadVideoById(id, time);
  }

  /**
   * The player is ready: it shows what the URL says, and waits for Play.
   */
  attach(player: YT.Player) {
    this.player = player;
    this.#cueFirst = true;

    const { list, seed } = this;
    const progress = readStored<Progress>(PROGRESS_KEY);

    /**
     * A reload goes on where the song was, when the URL still names that song.
     */
    if (seed && progress?.id === seed) this.#resume = progress;

    if (list) this.#startList(list, seed);
    else if (seed) void waitForPromise(this.#startPreferringSong(seed, ++this.#step));
  }

  detach() {
    this.player = undefined;
    this.#stopClock();
  }

  onStateChange = (event: YT.OnStateChangeEvent) => {
    const player = event.target;

    this.state = event.data;

    if (event.data === YT.PlayerState.PLAYING) {
      this.#startClock(player);
    } else {
      this.#stopClock();
      this.#readTime(player);
    }

    switch (event.data) {
      case YT.PlayerState.PLAYING:
        void waitForPromise(this.#check(this.index));

        break;
      case YT.PlayerState.ENDED:
        this.#advance(this.index + 1);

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

    this.#advance(this.index + 1);
  };

  willDestroy() {
    super.willDestroy();
    this.#stopClock();
  }

  /**
   * With "Songs only", a radio from a music video starts from its song version, because
   * YouTube's mix of a song version is mostly song versions, and the mix of a video mostly videos.
   */
  async #startPreferringSong(id: string, step: number) {
    let seed = id;

    if (this.songsOnly) {
      const song = await this.lookupSong(id);
      const other = song
        ? await this.versions.songVersionOf(song).catch(() => undefined)
        : undefined;

      if (step !== this.#step) return;

      if (other && other !== id) {
        seed = other;
        this.urlState.replace({ [PARAMS.seed]: seed });
      }
    }

    this.#startRadio(seed);
  }

  #startRadio(seed: string) {
    const generation = ++this.#generation;

    this.#lastPlayed = seed;
    this.queue = [seed];
    this.index = -1;
    this.#advance(0);
    this.#append(generation, mixOf(seed), { without: seed });
  }

  /**
   * Plays a list from its start, or from `at`, the song that the URL names after a reload.
   */
  #startList(list: string, at?: string) {
    const generation = ++this.#generation;

    this.queue = [];
    this.index = -1;
    this.#append(generation, list, { play: true, at });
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

  /**
   * Reads a list, and adds its songs to the end of the queue.
   *
   * - `without`: a song that is in the queue already, such as the seed of a mix
   * - `play`: plays the first new song, or `at` when the list has it
   */
  #append(
    generation: number,
    list: string,
    { without, play = false, at }: { without?: string; play?: boolean; at?: string },
  ) {
    const from = this.queue.length;
    const reading = this.readList(list).then((ids) => {
      if (generation !== this.#generation) return;

      const queued = new Set(this.queue);
      const added = ids.filter((id) => id !== without && !queued.has(id));

      this.queue = this.queue.concat(added);
      this.#lookUp(this.queue.slice(Math.max(0, this.index)));

      if (play) {
        const start = at ? this.queue.indexOf(at, from) : -1;

        this.#advance(start >= 0 ? start : from);
      }
    });

    this.reading = waitForPromise(reading);
  }

  /**
   * Plays the first song from `index` on that the radio does not skip.
   * It looks each song up before it loads anything, so blocked songs make no sound at all,
   * and a row of blocked songs goes by in one step.
   */
  #advance(index: number) {
    void waitForPromise(this.#advanceFrom(index, ++this.#step));
  }

  async #advanceFrom(index: number, step: number) {
    await this.blocklist.list.catch(() => undefined);

    /**
     * The first music video, for when "Songs only" finds no song version after it.
     */
    let video: number | undefined;

    for (let at = index; at < this.queue.length; at++) {
      const id = this.queue[at];

      if (!id || this.unplayable.has(id) || this.ratings.known(id) === "dislike") continue;

      const song = await this.lookupSong(id);

      /**
       * A newer skip, start or click took over while the lookup ran.
       */
      if (step !== this.#step) return;

      const blocked = song ? this.blocklist.blockedArtistOf(song) : undefined;

      if (song && blocked) {
        this.skips.add(song, blocked);
        continue;
      }

      if (this.songsOnly && song && !isSongVersion(song)) {
        video ??= at;
        continue;
      }

      this.#play(at);

      return;
    }

    /**
     * Only music videos are left: better a video than silence.
     */
    if (video !== undefined) {
      this.#play(video);

      return;
    }

    /**
     * The end of the queue.
     */
    const from = this.#lastPlayed ?? this.seed;

    if (this.autoplay && from) {
      this.#append(this.#generation, mixOf(from), { without: from, play: true });
    } else {
      this.player?.stopVideo();
    }
  }

  #play(index: number) {
    const id = this.queue[index];

    if (!id || !this.player) return;

    this.index = index;

    const resume = this.#resume?.id === id ? this.#resume.time : 0;

    this.#resume = undefined;

    if (this.#cueFirst) {
      this.#cueFirst = false;
      this.player.cueVideoById(id, resume);
    } else {
      this.player.loadVideoById(id, resume);
    }

    /**
     * The URL names the song that plays, so a reload stays on it.
     * `replace`, so the browser history gets no entry for each song.
     */
    this.urlState.replace({ [PARAMS.seed]: id });
    this.#lookUp(this.queue.slice(index));
    void this.#loadAspect(id);
    void this.ratings.refresh(id).catch(() => undefined);
  }

  #readTime(player: YT.Player) {
    const time = player.getCurrentTime();
    const duration = player.getDuration();

    if (time !== this.time) {
      const second = Math.floor(time) !== Math.floor(this.time);
      const id = this.current;

      this.time = time;

      if (second && id && this.state === YT.PlayerState.PLAYING) {
        writeStored(PROGRESS_KEY, { id, time });
      }
    }

    if (duration !== this.duration) this.duration = duration;
  }

  #startClock(player: YT.Player) {
    this.#stopClock();
    this.#readTime(player);
    this.#clock = setInterval(() => this.#readTime(player), CLOCK_MS);
  }

  #stopClock() {
    clearInterval(this.#clock);
    this.#clock = undefined;
  }

  /**
   * The shape of the player for a video: from the Data API, or else square for a song version,
   * whose video is its square cover, and 16:9 for anything else.
   */
  async #loadAspect(id: string) {
    if (this.aspects.has(id)) return;

    const video = await this.#videoOf(id);
    const song = video?.song ?? this.songs.get(id);

    this.aspects.set(id, video?.aspect ?? (song && isSongVersion(song) ? 1 : WIDE));
  }

  /**
   * Looks up the songs of the queue from the one that plays, in place of the songs that waited.
   */
  #lookUp(ids: readonly string[]) {
    this.#queueLookups(ids, true);
  }

  /**
   * With a sign-in, the Data API answers 50 songs in one call, so all lookups start now.
   * Without it, oEmbed answers one song a call: the lookups run in order, a few at a time,
   * so that the next songs come first and the page does not take 50 answers at once.
   */
  #queueLookups(ids: readonly string[], replace: boolean) {
    if (this.account.liveToken) {
      for (const id of ids) void this.lookupSong(id);

      return;
    }

    if (replace) this.#waiting = [];

    const waiting = new Set(this.#waiting);

    for (const id of ids) {
      if (this.songs.has(id) || this.#lookups.has(id) || waiting.has(id)) continue;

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
      await this.lookupSong(id);
    } finally {
      this.#running--;
      void this.#nextLookup();
    }
  }

  /**
   * The details of one song, from the store or from a lookup.
   */
  async lookupSong(id: string): Promise<Song | undefined> {
    const known = this.songs.get(id);

    if (known) return known;

    const song = (await this.#videoOf(id))?.song;

    if (song) this.songs.set(id, song);

    return song;
  }

  /**
   * One video from the Data API, 50 to a call, or from oEmbed without a sign-in.
   * oEmbed does not give the shape.
   */
  async #videoOf(id: string): Promise<Video | undefined> {
    let lookup = this.#lookups.get(id);

    if (!lookup) {
      const fromOEmbed = () =>
        songOf(id).then((song) => (song ? { song, aspect: undefined } : undefined));

      lookup = this.account.liveToken ? this.#videos.get(id).catch(fromOEmbed) : fromOEmbed();
      this.#lookups.set(id, lookup);
    }

    try {
      const video = await lookup;

      if (video?.aspect && !this.aspects.has(id)) this.aspects.set(id, video.aspect);

      return video;
    } catch {
      this.#lookups.delete(id);

      return undefined;
    }
  }

  /**
   * A song that started before its lookup finished: check it now.
   */
  async #check(index: number) {
    const id = this.queue[index];

    if (!id) return;

    const song = await this.lookupSong(id);

    await this.blocklist.list.catch(() => undefined);

    /**
     * The radio moved on while the lookup ran.
     */
    if (this.index !== index) return;

    const blocked = song ? this.blocklist.blockedArtistOf(song) : undefined;

    if (song && blocked) {
      this.skips.add(song, blocked);
      this.#advance(index + 1);

      return;
    }

    this.#lastPlayed = id;

    if (song && this.#lastRecorded !== id) {
      this.#lastRecorded = id;
      this.history.add(song);
    }
  }
}
