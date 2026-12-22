import { readStored, writeStored } from "#utils/storage.ts";
import { cleanTitle } from "#utils/youtube.ts";

import type { AlbumRef } from "#utils/browse-pages.ts";
import type { Found } from "#utils/google.ts";

/**
 * The letters and numbers of a title: "Don’t" and "Don't" are the same.
 */
export function keyOf(title: string): string {
  return title
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

/**
 * The first of the titles that is an album in the list. The whole title counts first, and then
 * the title without a subtitle, "(Deluxe Edition)", and the like.
 */
export function albumWith(titles: readonly string[], found: readonly Found[]): Found | undefined {
  const albums = found.filter((item) => item.kind === "album");

  for (const title of titles) {
    const whole = keyOf(title) || title;
    const clean = keyOf(cleanTitle(title).split(": ")[0] as string);
    const album =
      albums.find((item) => (keyOf(item.title) || item.title) === whole) ??
      (clean ? albums.find((item) => keyOf(cleanTitle(item.title)) === clean) : undefined);

    if (album) return album;
  }

  return undefined;
}

const STORAGE_KEY = "radio-filter/albums";
const KEPT = 200;
const MISS_MS = 24 * 60 * 60 * 1000;

/**
 * The albums of the last songs that the user looked up, and the time of each search that found none.
 */
export class KnownAlbums {
  #known = new Map<string, AlbumRef | number>(
    readStored<[string, AlbumRef | number][]>(STORAGE_KEY) ?? [],
  );

  get(id: string): AlbumRef | undefined {
    const known = this.#known.get(id);

    return typeof known === "object" ? known : undefined;
  }

  /**
   * Whether the searches found no album in the last day.
   */
  missed(id: string): boolean {
    const known = this.#known.get(id);

    return typeof known === "number" && Date.now() - known < MISS_MS;
  }

  set(id: string, album: AlbumRef) {
    this.#keep(id, album);
  }

  miss(id: string) {
    this.#keep(id, Date.now());
  }

  #keep(id: string, value: AlbumRef | number) {
    this.#known.delete(id);
    this.#known.set(id, value);

    for (const old of this.#known.keys()) {
      if (this.#known.size <= KEPT) break;

      this.#known.delete(old);
    }

    writeStored(STORAGE_KEY, Array.from(this.#known));
  }
}
