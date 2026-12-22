import { tracked } from "@glimmer/tracking";
import { trackedArray } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { creditsOfDescription, type DescribedCredits } from "#utils/credits.ts";
import { type Found, songFromFound, uploadsOf } from "#utils/google.ts";
import { type Lyrics, searchLyrics } from "#utils/lrclib.ts";
import { findRecording, type RecordingCredits, recordingCredits } from "#utils/musicbrainz.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import {
  artistNameOf,
  cleanTitle,
  isTopicChannel,
  type Song,
  songTitleOf,
} from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";
import type SongsService from "#services/songs.ts";
import type VersionsService from "#services/versions.ts";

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
 * How many albums the Artist tile reads songs from. The hidden player reads them for free.
 */
const ALBUMS_FOR_SONGS = 3;

/**
 * An artist by a channel of theirs: the " - Topic" channel, or their own channel.
 */
export function artistOfChannel(name: string, channel: string, channelId: string): ArtistRef {
  return isTopicChannel(channel) ? { name, topicId: channelId } : { name, channelId };
}

function sameTitle(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

const TOPICS_KEY = "radio-filter/topic-channels";
const PAGES_KEY = "radio-filter/browse-pages";
const MUSICBRAINZ_KEY = "radio-filter/musicbrainz";

/**
 * How many songs keep their MusicBrainz credits. One song takes about 2 KB.
 */
const MUSICBRAINZ_KEPT = 200;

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

type StoredPage =
  | { kind: "artist"; ref: ArtistRef; saved?: ArtistSaved }
  | { kind: "album"; ref: AlbumRef; saved?: AlbumSaved }
  | { kind: "credits"; ref: CreditsRef; saved?: CreditsSaved }
  | { kind: "lyrics"; ref: LyricsRef; saved?: LyricsSaved };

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
    const youtube = browse.youTubeCreditsOf(this.ref.id);
    /**
     * The song version names the song and its album exactly, so MusicBrainz waits for it.
     */
    const known = browse.knownMusicBrainzCredits(this.ref.id);
    const musicBrainz =
      known !== undefined
        ? Promise.resolve(known ?? undefined)
        : youtube
            .catch(() => undefined)
            .then((described) => browse.musicBrainzCreditsOf(this.ref.id, described));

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
    const versions = this.#browse.lyricsOf(this.ref.id);

    this.versions = versions;
    void this.#keep(versions);
  };

  async #keep(versions: Promise<Lyrics[]>) {
    try {
      this.saved = { versions: await versions };
      this.#browse.save();
    } catch {
      /* The tile shows the error, and the last saved lyrics stay for the next reload. */
    }
  }
}

export type BrowsePage = ArtistPage | AlbumPage | CreditsPage | LyricsPage;

function pageOf(browse: BrowseService, page: StoredPage): BrowsePage {
  switch (page.kind) {
    case "artist":
      return new ArtistPage(browse, page.ref, page.saved);
    case "album":
      return new AlbumPage(browse, page.ref, page.saved);
    case "credits":
      return new CreditsPage(browse, page.ref, page.saved);
    case "lyrics":
      return new LyricsPage(browse, page.ref, page.saved);
  }
}

/**
 * The Artist and Album tiles, one per artist and per album, and how a song leads to its artist
 * and its album. Every load starts from a click.
 */
export default class BrowseService extends Service {
  @service declare account: AccountService;
  @service declare songs: SongsService;
  @service declare versions: VersionsService;

  /**
   * The open Artist, Album, Song credits, and Lyrics tiles, in the order that they opened, which is also
   * their order in the saved layout. A reload keeps them with what they showed.
   */
  pages = trackedArray<BrowsePage>(
    (readStored<StoredPage[]>(PAGES_KEY) ?? []).map((page) => pageOf(this, page)),
  );

  /**
   * The " - Topic" channels found by name, so each artist costs the channel search once.
   */
  #topics = new Map<string, string>(readStored<[string, string][]>(TOPICS_KEY) ?? []);

  /**
   * The MusicBrainz credits of each song, oldest first, so a song costs MusicBrainz calls once.
   * `null`: MusicBrainz has no match for the song.
   */
  #musicBrainz = new Map<string, RecordingCredits | null>(
    readStored<[string, RecordingCredits | null][]>(MUSICBRAINZ_KEY) ?? [],
  );

  /**
   * The last "Go to" of a song, for its error on the menu of that song.
   */
  @tracked finding: { id: string; promise: Promise<unknown> } | undefined;

  openArtist = (artist: ArtistRef) => {
    this.#open(this.#find(ArtistPage.keyOf(artist)) ?? new ArtistPage(this, artist));
  };

  openAlbum = (album: AlbumRef) => {
    this.#open(this.#find(AlbumPage.keyOf(album)) ?? new AlbumPage(this, album));
  };

  /**
   * Call it from a click: YouTube's credits can open Google's sign-in window.
   */
  openCredits = (id: string) => {
    const ref = { id, title: this.songs.get(id)?.title };

    this.#open(this.#find(CreditsPage.keyOf(ref)) ?? new CreditsPage(this, ref));
  };

  openLyrics = (id: string) => {
    const ref = { id, title: this.songs.get(id)?.title };

    this.#open(this.#find(LyricsPage.keyOf(ref)) ?? new LyricsPage(this, ref));
  };

  close = (page: BrowsePage) => {
    const at = this.pages.indexOf(page);

    if (at >= 0) this.pages.splice(at, 1);
    this.save();
  };

  #find(key: string) {
    return this.pages.find((page) => page.key === key);
  }

  /**
   * A new tile splits the tile with the focus. An artist or an album that is open already
   * loads again in its own tile, which comes into view.
   */
  #open(page: BrowsePage) {
    if (this.pages.includes(page)) {
      requestAnimationFrame(() =>
        document
          .querySelector(`[data-pane="${CSS.escape(page.key)}"]`)
          ?.scrollIntoView({ block: "nearest" }),
      );
    } else {
      this.pages.push(page);
      this.save();
    }

    page.load();
  }

  save() {
    writeStored(
      PAGES_KEY,
      this.pages.map((page) => ({ kind: page.kind, ref: page.ref, saved: page.saved })),
    );
  }

  /**
   * The details of loaded songs, one at a time, so the radio's lookups go first.
   * A song that YouTube does not describe is left out.
   */
  async songsOf(ids: readonly string[]): Promise<Song[]> {
    const songs: Song[] = [];

    for (const id of ids) {
      const song = await this.songs.lookup(id);

      if (song) songs.push(song);
    }

    return songs;
  }

  /**
   * Call it from a click: it can open Google's sign-in window.
   */
  goToArtist = (id: string) => {
    this.finding = { id, promise: this.artistOfSong(id).then(this.openArtist) };
  };

  goToAlbum = (id: string) => {
    this.finding = { id, promise: this.albumOfSong(id).then(this.openAlbum) };
  };

  /**
   * Opens a YouTube Music page in a new tab. The tab opens during the click, so the browser
   * allows it, and gets its address when the lookup is done.
   */
  openOnYouTubeMusic = (id: string, page: "artist" | "album") => {
    const tab = window.open("about:blank", "_blank");

    const promise = (page === "artist" ? this.artistOfSong(id) : this.albumOfSong(id)).then(
      (found) => {
        const url =
          "list" in found
            ? `https://music.youtube.com/playlist?list=${found.list}`
            : `https://music.youtube.com/channel/${found.topicId ?? found.channelId}`;

        if (tab) tab.location.href = url;
      },
      (error: unknown) => {
        tab?.close();
        throw error;
      },
    );

    this.finding = { id, promise };
  };

  /**
   * A song version is on the artist's " - Topic" channel, and oEmbed tells that channel for free.
   * A music video needs one call (1 unit) for its channel.
   */
  async artistOfSong(id: string): Promise<ArtistRef> {
    const song = await this.songs.lookup(id);

    if (song && isTopicChannel(song.author) && song.channelId) {
      return { name: artistNameOf(song.author), topicId: song.channelId };
    }

    await this.account.ensureSignedIn();

    const details = await this.account.videoDetails(id);

    if (!details) throw new Error("YouTube did not give the artist of this song.");

    return artistOfChannel(
      artistNameOf(details.channelTitle),
      details.channelTitle,
      details.channelId,
    );
  }

  /**
   * Only a song version names its album, in its description. A music video goes through its
   * song version first. Then the album is among the playlists of the artist's " - Topic" channel.
   */
  async albumOfSong(id: string): Promise<AlbumRef> {
    await this.account.ensureSignedIn();

    const song = await this.songs.lookup(id);
    const songId = song ? await this.versions.songVersionOf(song) : undefined;

    if (!songId) throw new Error("YouTube has no album for this song.");

    const details = await this.account.videoDetails(songId);
    const title = details ? creditsOfDescription(details.description)?.album : undefined;

    if (!details || !title) throw new Error("YouTube has no album for this song.");

    const artist = { name: artistNameOf(details.channelTitle), topicId: details.channelId };
    const owned = await this.account.channelPlaylists(details.channelId);
    let album = owned.find((found) => found.kind === "album" && sameTitle(found.title, title));

    if (!album) {
      const found = await this.account.searchAlbums(`${artist.name} ${title}`);

      album = found.find((item) => sameTitle(item.title, title)) ?? found[0];
    }

    if (!album) throw new Error(`YouTube did not find the album "${title}".`);

    return { list: album.id, title: album.title, artist };
  }

  /**
   * The credits that YouTube gives a song version in its description. A music video goes through
   * its song version first, which can cost a search (100 units). The description costs 1 unit.
   */
  async youTubeCreditsOf(id: string): Promise<DescribedCredits | undefined> {
    if (!this.account.configured) {
      throw new Error(
        "YouTube's credits need Google sign-in, which is not set up for this app yet.",
      );
    }

    await this.account.ensureSignedIn();

    const song = await this.songs.lookup(id);
    const songId = song ? await this.versions.songVersionOf(song) : undefined;

    if (!songId)
      throw new Error("YouTube has no song version of this video, so it has no credits.");

    const details = await this.account.videoDetails(songId);

    return details ? creditsOfDescription(details.description) : undefined;
  }

  /**
   * The saved MusicBrainz credits of a song. `null`: no match. `undefined`: not looked up yet.
   */
  knownMusicBrainzCredits(id: string): RecordingCredits | null | undefined {
    return this.#musicBrainz.get(id);
  }

  /**
   * The lyrics of a song, by its title without "(Official Video)" and the like, and its artist.
   * A music video's title often starts with the artist, "Artist - Title", and its channel
   * can be a label's, so the title names the artist then.
   */
  async lyricsOf(id: string): Promise<Lyrics[]> {
    const song = await this.songs.lookup(id);

    if (!song) throw new Error("YouTube does not describe this song, so its lyrics are unknown.");

    const title = songTitleOf(song);
    const named = title === song.title || isTopicChannel(song.author);
    const artist = named ? artistNameOf(song.author) : (song.title.split(" - ")[0] as string);

    return searchLyrics(cleanTitle(title), artist.trim());
  }

  /**
   * The recording on MusicBrainz, by the title and artist of the song version, or else of the video.
   * A song keeps its credits, and a song version with no match keeps that too. Without the song
   * version, the match uses the video's title, so a miss can try again later.
   */
  async musicBrainzCreditsOf(
    id: string,
    described: DescribedCredits | undefined,
  ): Promise<RecordingCredits | undefined> {
    const song = await this.songs.lookup(id);
    const title = described?.title ?? (song ? songTitleOf(song) : undefined);
    const artist = described?.artists[0] ?? (song ? artistNameOf(song.author) : undefined);

    if (!title || !artist) return undefined;

    const recording = await findRecording(title, artist, described?.album);
    const credits = recording ? await recordingCredits(recording) : undefined;

    if (credits || described) this.#keepMusicBrainz(id, credits ?? null);

    return credits;
  }

  #keepMusicBrainz(id: string, credits: RecordingCredits | null) {
    const kept = this.#musicBrainz;

    kept.delete(id);
    kept.set(id, credits);

    for (const old of kept.keys()) {
      if (kept.size <= MUSICBRAINZ_KEPT) break;

      kept.delete(old);
    }

    writeStored(MUSICBRAINZ_KEY, Array.from(kept));
  }

  /**
   * The artist's " - Topic" channel: known from a song version, remembered from before,
   * or found by name with one channel search (100 units).
   */
  async topicOf(artist: ArtistRef): Promise<string> {
    if (artist.topicId) return artist.topicId;

    const key = artist.name.toLocaleLowerCase();
    const known = this.#topics.get(key);

    if (known) return known;

    await this.account.ensureSignedIn();

    const found = await this.account.findTopicChannel(artist.name);

    if (!found) {
      throw new Error(
        `YouTube did not find the channel "${artist.name} - Topic", which has the songs.`,
      );
    }

    this.#topics.set(key, found);
    writeStored(TOPICS_KEY, Array.from(this.#topics));

    return found;
  }

  /**
   * The albums and singles of the " - Topic" channel (1 unit).
   */
  async albumsOf(topicId: string): Promise<Found[]> {
    await this.account.ensureSignedIn();

    const owned = await this.account.channelPlaylists(topicId);

    return owned.filter((found) => found.kind === "album");
  }

  /**
   * The songs of the " - Topic" channel, most viewed first (100 units).
   * If YouTube lists none, the songs of the first albums fill in, which the hidden player reads.
   */
  async songsOfArtist(artist: ArtistRef, topicId: string): Promise<string[]> {
    await this.account.ensureSignedIn();

    const songs = await this.account.channelSongs(topicId);

    if (songs.length) {
      this.songs.know(songs.map(songFromFound));

      return songs.map((song) => song.id);
    }

    const albums = await this.albumsOf(topicId);

    if (!albums.length) {
      throw new Error(`YouTube listed no songs and no albums for ${artist.name}.`);
    }

    return this.#songsOfAlbums(albums.slice(0, ALBUMS_FOR_SONGS));
  }

  async #songsOfAlbums(albums: Found[]): Promise<string[]> {
    const lists = await Promise.all(
      albums.map((album) => this.songs.readList(album.id).catch(() => [])),
    );
    const ids = Array.from(new Set(lists.flat()));

    this.songs.describe(ids);

    return ids;
  }

  async read(list: string): Promise<string[]> {
    const ids = await this.songs.readList(list);

    this.songs.describe(ids);

    return ids;
  }
}
