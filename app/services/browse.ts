import { tracked } from "@glimmer/tracking";
import { trackedArray } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { albumOfDescription, type Found, songFromFound, uploadsOf } from "#utils/google.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import { artistNameOf, isTopicChannel, type Song } from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";
import type RadioService from "#services/radio.ts";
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

type StoredPage =
  | { kind: "artist"; ref: ArtistRef; saved?: ArtistSaved }
  | { kind: "album"; ref: AlbumRef; saved?: AlbumSaved };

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

export type BrowsePage = ArtistPage | AlbumPage;

/**
 * The Artist and Album tiles, one per artist and per album, and how a song leads to its artist
 * and its album. Every load starts from a click.
 */
export default class BrowseService extends Service {
  @service declare account: AccountService;
  @service declare radio: RadioService;
  @service declare versions: VersionsService;

  /**
   * The open Artist and Album tiles, in the order that they opened, which is also their order
   * in the saved layout. A reload keeps them with the songs that they showed.
   */
  pages = trackedArray<BrowsePage>(
    (readStored<StoredPage[]>(PAGES_KEY) ?? []).map((page) =>
      page.kind === "artist"
        ? new ArtistPage(this, page.ref, page.saved)
        : new AlbumPage(this, page.ref, page.saved),
    ),
  );

  /**
   * The " - Topic" channels found by name, so each artist costs the channel search once.
   */
  #topics = new Map<string, string>(readStored<[string, string][]>(TOPICS_KEY) ?? []);

  /**
   * The last "Go to" from a menu, for its error.
   */
  @tracked finding: Promise<unknown> | undefined;

  openArtist = (artist: ArtistRef) => {
    this.#open(this.#find(ArtistPage.keyOf(artist)) ?? new ArtistPage(this, artist));
  };

  openAlbum = (album: AlbumRef) => {
    this.#open(this.#find(AlbumPage.keyOf(album)) ?? new AlbumPage(this, album));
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
      const song = await this.radio.lookupSong(id);

      if (song) songs.push(song);
    }

    return songs;
  }

  /**
   * Call it from a click: it can open Google's sign-in window.
   */
  goToArtist = (id: string) => {
    this.finding = this.artistOfSong(id).then(this.openArtist);
  };

  goToAlbum = (id: string) => {
    this.finding = this.albumOfSong(id).then(this.openAlbum);
  };

  /**
   * Opens a YouTube Music page in a new tab. The tab opens during the click, so the browser
   * allows it, and gets its address when the lookup is done.
   */
  openOnYouTubeMusic = (id: string, page: "artist" | "album") => {
    const tab = window.open("about:blank", "_blank");

    this.finding = (page === "artist" ? this.artistOfSong(id) : this.albumOfSong(id)).then(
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
  };

  /**
   * A song version is on the artist's " - Topic" channel, and oEmbed tells that channel for free.
   * A music video needs one call (1 unit) for its channel.
   */
  async artistOfSong(id: string): Promise<ArtistRef> {
    const song = await this.radio.lookupSong(id);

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

    const song = await this.radio.lookupSong(id);
    const songId = song ? await this.versions.songVersionOf(song) : undefined;

    if (!songId) throw new Error("YouTube has no album for this song.");

    const details = await this.account.videoDetails(songId);
    const title = details ? albumOfDescription(details.description) : undefined;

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
      this.radio.know(songs.map(songFromFound));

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
      albums.map((album) => this.radio.readList(album.id).catch(() => [])),
    );
    const ids = Array.from(new Set(lists.flat()));

    this.radio.describe(ids);

    return ids;
  }

  async read(list: string): Promise<string[]> {
    const ids = await this.radio.readList(list);

    this.radio.describe(ids);

    return ids;
  }
}
