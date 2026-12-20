import { tracked } from "@glimmer/tracking";
import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";
import { waitForPromise } from "@ember/test-waiters";

import bundledUrl from "#app/data/zoundhub-artists.json?url";
import { DEFAULT_MIN_RATING, PARAMS } from "#utils/params.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import {
  ArtistIndex,
  artistKey,
  type BundledList,
  sameETag,
  updatedOf,
  ZOUNDHUB_URL,
  type ZoundhubArtist,
  type ZoundhubList,
} from "#utils/zoundhub.ts";

import type UrlStateService from "#services/url-state.ts";

const ALLOWED_KEY = "radio-filter/allowed-artists";

export interface LoadedList {
  total: number;
  index: ArtistIndex;
  /**
   * The newest change to an artist in the list.
   */
  updated: string;
  etag: string | undefined;
}

function loaded(artists: ZoundhubArtist[], updated: string, etag: string | undefined): LoadedList {
  return { total: artists.length, index: new ArtistIndex(artists), updated, etag };
}

/**
 * Which songs the radio skips: songs by an artist on the Zoundhub list,
 * with a rating at or above `minRating`.
 */
export default class BlocklistService extends Service {
  @service("url-state") declare urlState: UrlStateService;

  /**
   * Artists that the user took off the list with Undo, by `artistKey`.
   */
  allowed = trackedSet<string>(readStored<string[]>(ALLOWED_KEY) ?? []);

  /**
   * The copy in this repository first, so the radio works on any host and without zoundhub.com.
   * `checkForUpdate` replaces it when zoundhub.com has a newer list.
   */
  @tracked list: Promise<LoadedList> = this.#use(this.#loadBundled());

  /**
   * The list in use, once it loaded. Lookups read it with no promise.
   */
  @tracked loaded: LoadedList | undefined;

  #use(list: Promise<LoadedList>): Promise<LoadedList> {
    void list.then(
      (value) => (this.loaded = value),
      () => undefined,
    );

    return list;
  }

  /**
   * - `current`: the list in use is the newest
   * - `updated`: zoundhub.com had a newer list, and the radio uses it now
   */
  @tracked update: Promise<"current" | "updated"> | undefined;

  checkForUpdate() {
    this.update ??= waitForPromise(this.#checkForUpdate());
  }

  async #loadBundled(): Promise<LoadedList> {
    const response = await fetch(bundledUrl);

    if (!response.ok) throw new Error(`The artist list did not load (${response.status}).`);

    const data = (await response.json()) as BundledList;

    return loaded(data.artists, data.updated, data.etag);
  }

  /**
   * The browser keeps the last download, and asks zoundhub.com for the list only if it changed.
   */
  async #checkForUpdate(): Promise<"current" | "updated"> {
    const bundled = await this.list;
    const response = await fetch(ZOUNDHUB_URL);

    if (!response.ok) throw new Error(`zoundhub.com answered ${response.status}.`);

    const etag = response.headers.get("etag");

    if (sameETag(etag, bundled.etag)) {
      await response.body?.cancel();

      return "current";
    }

    const data = (await response.json()) as ZoundhubList;
    const updated = updatedOf(data);

    if (updated <= bundled.updated) return "current";

    this.list = this.#use(Promise.resolve(loaded(data.artists, updated, etag ?? undefined)));

    return "updated";
  }

  get minRating(): number {
    const value = Number(this.urlState.param(PARAMS.minRating));

    return value >= 1 && value <= 5 ? value : DEFAULT_MIN_RATING;
  }

  set minRating(value: number) {
    this.urlState.update({
      [PARAMS.minRating]: value === DEFAULT_MIN_RATING ? null : String(value),
    });
  }

  /**
   * The artist of a video, if the loaded list has it, at any rating.
   * Before the list loads, no artist is listed.
   */
  find(video: { author: string; title: string }): ZoundhubArtist | undefined {
    return this.loaded?.index.find(video);
  }

  /**
   * The artist of a video, if the Zoundhub list has it, at any rating.
   * Waits for the list, for the check before a song plays.
   */
  async listedArtist(video: {
    author: string;
    title: string;
  }): Promise<ZoundhubArtist | undefined> {
    const { index } = await this.list;

    return index.find(video);
  }

  /**
   * Whether the radio skips the songs of a listed artist.
   */
  blocks(artist: ZoundhubArtist): boolean {
    return artist.rating >= this.minRating && !this.allowed.has(artistKey(artist.name));
  }

  allow(artist: ZoundhubArtist) {
    this.allowed.add(artistKey(artist.name));
    writeStored(ALLOWED_KEY, Array.from(this.allowed));
  }
}
