import { tracked } from "@glimmer/tracking";

import { type Found, uploadsOf } from "#utils/google.ts";
import { isTopicChannel, type Song } from "#utils/youtube.ts";

import type BrowseService from "#services/browse.ts";
import type { DescribedCredits } from "#utils/credits.ts";
import type { SimilarSong } from "#utils/listenbrainz.ts";
import type { Lyrics } from "#utils/lrclib.ts";
import type { RecordingCredits } from "#utils/musicbrainz.ts";

export interface ArtistRef {
  name: string;
  /**
   * The " - Topic" channel: the song versions, and the albums. YouTube Music's artist page.
   */
  topicId?: string;
  /**
   * The artist's own channel, for the music videos.
   */
  channelId?: string;
}

export interface AlbumRef {
  list: string;
  title: string;
  artist?: ArtistRef;
}

/**
 * An artist by a channel of theirs: the " - Topic" channel, or their own channel.
 */
export function artistOfChannel(name: string, channel: string, channelId: string): ArtistRef {
  return isTopicChannel(channel) ? { name, topicId: channelId } : { name, channelId };
}

/**
 * What a tile showed, so a reload shows it again without a call to YouTube.
 */
interface ArtistSaved {
  albums: Found[];
  songs: Song[];
  videos?: Song[];
}

interface AlbumSaved {
  songs: Song[];
}

export interface CreditsRef {
  id: string;
  /**
   * The song's title when the tile opened, for the title bar after a reload.
   */
  title?: string;
}

interface CreditsSaved {
  youtube?: DescribedCredits;
  musicBrainz?: RecordingCredits;
}

export interface LyricsRef {
  id: string;
  /**
   * The song's title when the tile opened, for the title bar after a reload.
   */
  title?: string;
}

interface LyricsSaved {
  versions: Lyrics[];
}

export interface SimilarRef {
  id: string;
  /**
   * The song's title when the tile opened, for the title bar after a reload.
   */
  title?: string;
}

interface SimilarSaved {
  songs: SimilarSong[];
}

export type StoredPage = {
  /**
   * When the tile loaded.
   */
  at: number;
} & (
  | { kind: "artist"; ref: ArtistRef; saved?: ArtistSaved }
  | { kind: "album"; ref: AlbumRef; saved?: AlbumSaved }
  | { kind: "credits"; ref: CreditsRef; saved?: CreditsSaved }
  | { kind: "lyrics"; ref: LyricsRef; saved?: LyricsSaved }
  | { kind: "similar"; ref: SimilarRef; saved?: SimilarSaved }
);

function idsOf(songs: readonly Song[]) {
  return songs.map((song) => song.id);
}

/**
 * An Artist tile. Its songs load from a click, and stay after a reload.
 */
export class ArtistPage {
  readonly kind = "artist";
  readonly key: string;
  #browse: BrowseService;

  @tracked ref: ArtistRef;
  @tracked albums: Promise<Found[]> | undefined;
  @tracked songs: Promise<string[]> | undefined;
  @tracked videos: Promise<string[]> | undefined;

  saved: ArtistSaved | undefined;
  at = Date.now();

  /**
   * The saved songs, for the rows to show before the radio looks them up.
   */
  known = new Map<string, Song>();

  constructor(browse: BrowseService, ref: ArtistRef, saved?: ArtistSaved) {
    this.#browse = browse;
    this.ref = ref;
    this.key = ArtistPage.keyOf(ref);

    if (saved) {
      this.saved = saved;
      this.albums = Promise.resolve(saved.albums);
      this.songs = Promise.resolve(idsOf(saved.songs));
      this.videos = saved.videos ? Promise.resolve(idsOf(saved.videos)) : undefined;

      for (const song of saved.songs.concat(saved.videos ?? [])) this.known.set(song.id, song);
    }
  }

  static keyOf(ref: ArtistRef) {
    return `artist:${ref.name.toLocaleLowerCase()}`;
  }

  get title() {
    return this.ref.name;
  }

  get loaded() {
    return this.songs !== undefined;
  }

  load = () => {
    const browse = this.#browse;
    const ref = this.ref;
    const topic = browse.topicOf(ref).then((topicId) => {
      if (!this.ref.topicId) this.ref = { ...this.ref, topicId };

      return topicId;
    });

    this.albums = topic.then((id) => browse.albumsOf(id));
    this.songs = topic.then((id) => browse.songsOfArtist(ref, id));
    this.videos =
      ref.channelId && ref.channelId !== ref.topicId
        ? browse.read(uploadsOf(ref.channelId))
        : undefined;

    void this.#keep(this.albums, this.songs, this.videos);
  };

  /**
   * A page that did not load keeps what it had before.
   */
  async #keep(
    albums: Promise<Found[]>,
    songs: Promise<string[]>,
    videos: Promise<string[]> | undefined,
  ) {
    try {
      const browse = this.#browse;

      this.saved = {
        albums: await albums,
        songs: await browse.songsOf(await songs),
        videos: videos ? await browse.songsOf(await videos) : undefined,
      };
      this.at = Date.now();
      browse.save();
    } catch {
      /* The tile shows the error, and the last saved songs stay for the next reload. */
    }
  }
}

/**
 * An Album tile. Its songs load from a click, and stay after a reload.
 */
export class AlbumPage {
  readonly kind = "album";
  readonly key: string;
  readonly ref: AlbumRef;
  #browse: BrowseService;

  @tracked songs: Promise<string[]> | undefined;

  saved: AlbumSaved | undefined;
  at = Date.now();

  /**
   * The saved songs, for the rows to show before the radio looks them up.
   */
  known = new Map<string, Song>();

  constructor(browse: BrowseService, ref: AlbumRef, saved?: AlbumSaved) {
    this.#browse = browse;
    this.ref = ref;
    this.key = AlbumPage.keyOf(ref);

    if (saved) {
      this.saved = saved;
      this.songs = Promise.resolve(idsOf(saved.songs));

      for (const song of saved.songs) this.known.set(song.id, song);
    }
  }

  static keyOf(ref: AlbumRef) {
    return `album:${ref.list}`;
  }

  get title() {
    return this.ref.title;
  }

  get loaded() {
    return this.songs !== undefined;
  }

  load = () => {
    const songs = this.#browse.read(this.ref.list);

    this.songs = songs;
    void this.#keep(songs);
  };

  async #keep(songs: Promise<string[]>) {
    try {
      this.saved = { songs: await this.#browse.songsOf(await songs) };
      this.at = Date.now();
      this.#browse.save();
    } catch {
      /* The tile shows the error, and the last saved songs stay for the next reload. */
    }
  }
}

/**
 * A Song credits tile: the credits in the description of the song version on YouTube,
 * with the people and roles that MusicBrainz adds. They load from a click, and stay after a reload.
 */
export class CreditsPage {
  readonly kind = "credits";
  readonly key: string;
  readonly ref: CreditsRef;
  #browse: BrowseService;

  /**
   * `undefined` in the promise: the song has no credits there.
   */
  @tracked youtube: Promise<DescribedCredits | undefined> | undefined;
  @tracked musicBrainz: Promise<RecordingCredits | undefined> | undefined;

  saved: CreditsSaved | undefined;
  at = Date.now();

  constructor(browse: BrowseService, ref: CreditsRef, saved?: CreditsSaved) {
    this.#browse = browse;
    this.ref = ref;
    this.key = CreditsPage.keyOf(ref);

    if (saved) {
      this.saved = saved;
      this.youtube = Promise.resolve(saved.youtube);
      this.musicBrainz = Promise.resolve(saved.musicBrainz);
    }
  }

  static keyOf(ref: CreditsRef) {
    return `credits:${ref.id}`;
  }

  get title() {
    const title = this.#browse.songs.get(this.ref.id)?.title ?? this.ref.title;

    return title ? `Credits: ${title}` : "Song credits";
  }

  get loaded() {
    return this.youtube !== undefined;
  }

  load = () => {
    const browse = this.#browse;
    const youtube = browse.credits.fromYouTube(this.ref.id);
    /**
     * The song version names the song and its album exactly, so MusicBrainz waits for it.
     */
    const known = browse.credits.knownFromMusicBrainz(this.ref.id);
    const musicBrainz =
      known !== undefined
        ? Promise.resolve(known ?? undefined)
        : youtube
            .catch(() => undefined)
            .then((described) => browse.credits.fromMusicBrainz(this.ref.id, described));

    this.youtube = youtube;
    this.musicBrainz = musicBrainz;
    void this.#keep(youtube, musicBrainz);
  };

  async #keep(
    youtube: Promise<DescribedCredits | undefined>,
    musicBrainz: Promise<RecordingCredits | undefined>,
  ) {
    const [fromYouTube, fromMusicBrainz] = await Promise.allSettled([youtube, musicBrainz]);

    this.saved = {
      youtube: fromYouTube.status === "fulfilled" ? fromYouTube.value : this.saved?.youtube,
      musicBrainz:
        fromMusicBrainz.status === "fulfilled" ? fromMusicBrainz.value : this.saved?.musicBrainz,
    };
    this.at = Date.now();
    this.#browse.save();
  }
}

/**
 * A Lyrics tile: the versions of the song's lyrics on LRCLIB. They load from a click,
 * and stay after a reload.
 */
export class LyricsPage {
  readonly kind = "lyrics";
  readonly key: string;
  readonly ref: LyricsRef;
  #browse: BrowseService;

  @tracked versions: Promise<Lyrics[]> | undefined;

  saved: LyricsSaved | undefined;
  at = Date.now();

  constructor(browse: BrowseService, ref: LyricsRef, saved?: LyricsSaved) {
    this.#browse = browse;
    this.ref = ref;
    this.key = LyricsPage.keyOf(ref);

    if (saved) {
      this.saved = saved;
      this.versions = Promise.resolve(saved.versions);
    }
  }

  static keyOf(ref: LyricsRef) {
    return `lyrics:${ref.id}`;
  }

  get title() {
    const title = this.#browse.songs.get(this.ref.id)?.title ?? this.ref.title;

    return title ? `Lyrics: ${title}` : "Lyrics";
  }

  get loaded() {
    return this.versions !== undefined;
  }

  load = () => {
    const versions = this.#browse.lyrics.of(this.ref.id);

    this.versions = versions;
    void this.#keep(versions);
  };

  async #keep(versions: Promise<Lyrics[]>) {
    try {
      this.saved = { versions: await versions };
      this.at = Date.now();
      this.#browse.save();
    } catch {
      /* The tile shows the error, and the last saved lyrics stay for the next reload. */
    }
  }
}

/**
 * A Similar songs tile: the songs that ListenBrainz users listen to with the song.
 * They load from a click, and stay after a reload.
 */
export class SimilarPage {
  readonly kind = "similar";
  readonly key: string;
  readonly ref: SimilarRef;
  #browse: BrowseService;

  @tracked songs: Promise<SimilarSong[]> | undefined;

  saved: SimilarSaved | undefined;
  at = Date.now();

  constructor(browse: BrowseService, ref: SimilarRef, saved?: SimilarSaved) {
    this.#browse = browse;
    this.ref = ref;
    this.key = SimilarPage.keyOf(ref);

    if (saved) {
      this.saved = saved;
      this.songs = Promise.resolve(saved.songs);
    }
  }

  static keyOf(ref: SimilarRef) {
    return `similar:${ref.id}`;
  }

  get title() {
    const title = this.#browse.songs.get(this.ref.id)?.title ?? this.ref.title;

    return title ? `Similar to ${title}` : "Similar songs";
  }

  get loaded() {
    return this.songs !== undefined;
  }

  load = () => {
    const songs = this.#browse.similar.of(this.ref.id);

    this.songs = songs;
    void this.#keep(songs);
  };

  async #keep(songs: Promise<SimilarSong[]>) {
    try {
      this.saved = { songs: await songs };
      this.at = Date.now();
      this.#browse.save();
    } catch {
      /* The tile shows the error, and the last saved songs stay for the next reload. */
    }
  }
}

export type BrowsePage = ArtistPage | AlbumPage | CreditsPage | LyricsPage | SimilarPage;

function openPage(browse: BrowseService, page: StoredPage): BrowsePage {
  switch (page.kind) {
    case "artist":
      return new ArtistPage(browse, page.ref, page.saved);
    case "album":
      return new AlbumPage(browse, page.ref, page.saved);
    case "credits":
      return new CreditsPage(browse, page.ref, page.saved);
    case "lyrics":
      return new LyricsPage(browse, page.ref, page.saved);
    case "similar":
      return new SimilarPage(browse, page.ref, page.saved);
  }
}

/**
 * A tile as it was before the reload.
 */
export function pageOf(browse: BrowseService, stored: StoredPage): BrowsePage {
  const page = openPage(browse, stored);

  page.at = stored.at;

  return page;
}
