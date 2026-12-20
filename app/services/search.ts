import { tracked } from "@glimmer/tracking";
import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { type SearchKind, type SearchResults, songFromFound } from "#utils/google.ts";
import { readAll } from "#utils/list-reader.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type RadioService from "#services/radio.ts";
import type TilesService from "#services/tiles.ts";

const KINDS_KEY = "radio-filter/search-kinds";
const TOPIC = /\s-\sTopic$/i;

/**
 * Fewer song versions than this, and the songs of the albums fill in.
 */
const FEW_SONGS = 5;
const ALBUMS_FOR_SONGS = 3;
const VIDEOS_KEY = "radio-filter/search-videos";

export const SEARCH_KINDS: readonly SearchKind[] = ["track", "artist", "album"];

/**
 * Music search, with the Data API. Songs and artists cost 100 quota units together,
 * and albums 100 more, so a search runs only when the user asks, not when a checkbox changes.
 */
export default class SearchService extends Service {
  @service declare account: AccountService;
  @service declare radio: RadioService;
  @service declare tiles: TilesService;

  @tracked query = "";
  @tracked results: Promise<SearchResults> | undefined;

  /**
   * What the next search looks for.
   */
  kinds = trackedSet<SearchKind>(readStored<SearchKind[]>(KINDS_KEY) ?? SEARCH_KINDS);

  /**
   * Music videos among the songs. Off, songs are song versions only.
   * It filters the results that are already here, so it costs no search.
   */
  @tracked includeVideos = readStored<boolean>(VIDEOS_KEY) ?? false;

  setIncludeVideos = (on: boolean) => {
    this.includeVideos = on;
    writeStored(VIDEOS_KEY, on);
  };

  /**
   * What the shown results looked for.
   */
  @tracked searched: readonly SearchKind[] = [];

  toggleKind = (kind: SearchKind) => {
    if (this.kinds.has(kind)) {
      this.kinds.delete(kind);
    } else {
      this.kinds.add(kind);
    }

    writeStored(KINDS_KEY, Array.from(this.kinds));
  };

  /**
   * YouTube's search often finds an artist's music videos, and few of its song versions.
   * Album lists belong to the artist's " - Topic" channel, so their songs are song versions,
   * and the hidden player reads them for free. An album search costs 100 units, so it runs
   * only when the albums are not here yet.
   */
  async #withAlbumSongs(query: string, results: SearchResults): Promise<SearchResults> {
    const songVersions = results.songs.filter((song) => TOPIC.test(song.channel));

    if (this.includeVideos || songVersions.length >= FEW_SONGS) return results;

    const albums = results.albums.length ? results.albums : await this.account.searchAlbums(query);
    const lists = await readAll(
      this.radio.reader,
      albums.slice(0, ALBUMS_FOR_SONGS).map((album) => album.id),
    );
    const known = new Set(results.songs.map((song) => song.id));
    const albumSongs = Array.from(new Set(lists.flat())).filter((id) => !known.has(id));

    this.radio.describe(albumSongs);

    return { ...results, albumSongs };
  }

  /**
   * Call it from a submit: without a sign-in, it opens Google's sign-in window first.
   */
  run = (query: string) => {
    const kinds = SEARCH_KINDS.filter((kind) => this.kinds.has(kind));

    this.query = query;
    this.tiles.show("search");

    if (!query.trim() || kinds.length === 0) {
      this.results = undefined;

      return;
    }

    this.searched = kinds;
    this.results = this.account
      .ensureSignedIn()
      .then(() => this.account.search(query.trim(), kinds))
      .then(async (results) => {
        /**
         * The rows show these songs with no lookup.
         */
        this.radio.know(results.songs.map(songFromFound));

        return kinds.includes("track") ? this.#withAlbumSongs(query.trim(), results) : results;
      });
  };
}
