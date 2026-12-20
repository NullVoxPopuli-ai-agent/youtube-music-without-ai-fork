import { tracked } from "@glimmer/tracking";
import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { type SearchKind, type SearchResults, songFromFound } from "#utils/google.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type BrowseService from "#services/browse.ts";
import type RadioService from "#services/radio.ts";
import type TilesService from "#services/tiles.ts";

const KINDS_KEY = "radio-filter/search-kinds";
const TOPIC = /\s-\sTopic$/i;

/**
 * Fewer song versions than this, and the songs of the albums fill in.
 */
const FEW_SONGS = 5;
const VIDEOS_KEY = "radio-filter/search-videos";

export const SEARCH_KINDS: readonly SearchKind[] = ["track", "artist", "album"];

/**
 * Music search, with the Data API. Songs and artists cost 100 quota units together,
 * and albums 100 more, so a search runs only when the user asks, not when a checkbox changes.
 */
export default class SearchService extends Service {
  @service declare account: AccountService;
  @service declare radio: RadioService;
  @service declare browse: BrowseService;
  @service declare tiles: TilesService;

  @tracked query = "";
  @tracked results: Promise<SearchResults> | undefined;

  /**
   * What the next search looks for.
   */
  kinds = trackedSet<SearchKind>(readStored<SearchKind[]>(KINDS_KEY) ?? SEARCH_KINDS);

  /**
   * A Videos group with the music videos: the results that are not on a " - Topic" channel.
   * Songs are always song versions. It shows results that are already here, so it costs no search.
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
   * Then the songs of the first artist's " - Topic" channel fill in: one channel search to find
   * that channel (once for each artist), and one search in it (100 units each).
   */
  async #withArtistSongs(results: SearchResults): Promise<SearchResults> {
    const songVersions = results.songs.filter((song) => TOPIC.test(song.channel));
    const artist = results.artists[0];

    if (songVersions.length >= FEW_SONGS || !artist) return results;

    try {
      const topicId = await this.browse.topicOf(
        TOPIC.test(artist.channel)
          ? { name: artist.title, topicId: artist.channelId }
          : { name: artist.title, channelId: artist.channelId },
      );
      const songs = await this.account.channelSongs(topicId);
      const known = new Set(results.songs.map((song) => song.id));

      this.radio.know(songs.map(songFromFound));

      return {
        ...results,
        albumSongs: songs.map((song) => song.id).filter((id) => !known.has(id)),
      };
    } catch {
      /**
       * The search results stand without the extra songs.
       */
      return results;
    }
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

        return kinds.includes("track") ? this.#withArtistSongs(results) : results;
      });
  };
}
