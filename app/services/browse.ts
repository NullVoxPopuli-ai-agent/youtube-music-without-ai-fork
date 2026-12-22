import { trackedArray } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import {
  AlbumPage,
  type AlbumRef,
  artistOfChannel,
  ArtistPage,
  type ArtistRef,
  type BrowsePage,
  CreditsPage,
  LyricsPage,
  pageOf,
  type StoredPage,
} from "#utils/browse-pages.ts";
import { creditsOfDescription } from "#utils/credits.ts";
import { type Found, songFromFound, type VideoDetails } from "#utils/google.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import {
  artistNameOf,
  artistOf,
  cleanTitle,
  isTopicChannel,
  type Song,
  songTitleOf,
} from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";
import type CreditsService from "#services/credits.ts";
import type ErrorsService from "#services/errors.ts";
import type LyricsService from "#services/lyrics.ts";
import type SongsService from "#services/songs.ts";
import type VersionsService from "#services/versions.ts";

/**
 * How many albums the Artist tile reads songs from. The hidden player reads them for free.
 */
const ALBUMS_FOR_SONGS = 3;

function sameTitle(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

/**
 * The album that a song version names in its description.
 */
function albumIn(details: VideoDetails | undefined): string | undefined {
  return details ? creditsOfDescription(details.description)?.album : undefined;
}

const TOPICS_KEY = "radio-filter/topic-channels";
const PAGES_KEY = "radio-filter/browse-pages";

/**
 * The Artist and Album tiles, one per artist and per album, and how a song leads to its artist
 * and its album. Every load starts from a click.
 */
export default class BrowseService extends Service {
  @service declare account: AccountService;
  @service declare credits: CreditsService;
  @service declare errors: ErrorsService;
  @service declare lyrics: LyricsService;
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
    this.errors.watch(this.artistOfSong(id).then(this.openArtist));
  };

  goToAlbum = (id: string) => {
    this.errors.watch(this.albumOfSong(id).then(this.openAlbum));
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

    this.errors.watch(promise);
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
   * Only a song version names its album, in its description. The description tells a song version
   * better than the channel name, which can lack " - Topic", so the song itself goes first (1 unit).
   * A music video goes through its song version. Then the album is among the playlists of the
   * artist's " - Topic" channel.
   */
  async albumOfSong(id: string): Promise<AlbumRef> {
    await this.account.ensureSignedIn();

    let details = await this.account.videoDetails(id);
    let title = albumIn(details);

    if (!title) {
      const songId = await this.#songVersionOf(id);

      details = songId && songId !== id ? await this.account.videoDetails(songId) : undefined;
      title = albumIn(details);
    }

    if (!details || !title) {
      throw new Error("The app did not find the album of this song on YouTube.");
    }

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
   * The song version of a song: known, or from a search of all music (100 units). That search often
   * finds only music videos, so the next one looks in the artist's " - Topic" channel, which has
   * only song versions (100 units, and 100 more the first time for the channel of an artist).
   */
  async #songVersionOf(id: string): Promise<string | undefined> {
    const song = await this.songs.lookup(id);

    if (!song) return undefined;

    const songId = await this.versions.songVersionOf(song);

    if (songId) return songId;

    const topicId = await this.#findTopic(artistOf(song));

    if (!topicId) return undefined;

    const found = await this.account.channelSongs(topicId, cleanTitle(songTitleOf(song)));

    return this.versions.songVersionIn(found, song);
  }

  /**
   * The artist's " - Topic" channel: known from a song version, remembered from before,
   * or found by name with one channel search (100 units).
   */
  async topicOf(artist: ArtistRef): Promise<string> {
    if (artist.topicId) return artist.topicId;

    const found = await this.#findTopic(artist.name);

    if (!found) {
      throw new Error(
        `YouTube did not find the channel "${artist.name} - Topic", which has the songs.`,
      );
    }

    return found;
  }

  async #findTopic(name: string): Promise<string | undefined> {
    const key = name.toLocaleLowerCase();
    const known = this.#topics.get(key);

    if (known) return known;

    await this.account.ensureSignedIn();

    const found = await this.account.findTopicChannel(name);

    if (found) {
      this.#topics.set(key, found);
      writeStored(TOPICS_KEY, Array.from(this.#topics));
    }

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
