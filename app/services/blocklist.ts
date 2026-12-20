import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { DEFAULT_MIN_RATING, PARAMS } from "#utils/params.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import {
  ArtistIndex,
  artistKey,
  ZOUNDHUB_URL,
  type ZoundhubArtist,
  type ZoundhubList,
} from "#utils/zoundhub.ts";

import type UrlStateService from "#services/url-state.ts";

const ALLOWED_KEY = "radio-filter/allowed-artists";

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

  list: Promise<{ total: number; index: ArtistIndex; flagged: number }> = this.#load();

  async #load() {
    const response = await fetch(ZOUNDHUB_URL);

    if (!response.ok) throw new Error(`The Zoundhub list did not load (${response.status}).`);

    const data = (await response.json()) as ZoundhubList;

    return {
      total: data.total,
      index: new ArtistIndex(data.artists),
      flagged: data.artists.filter((artist) => artist.rating >= DEFAULT_MIN_RATING).length,
    };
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
   * The artist of a video, if the Zoundhub list has it, at any rating.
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
