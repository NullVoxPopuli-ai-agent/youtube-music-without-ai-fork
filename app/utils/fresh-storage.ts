import { trackedMap } from "@ember/reactive/collections";

import { readStored, writeStored } from "#utils/storage.ts";

/**
 * YouTube lets an app keep its data for 30 days. After that, the app must delete it or get it again.
 * localStorage never expires, so each saved item has the time that it came from YouTube.
 *
 * https://developers.google.com/youtube/terms/developer-policies#e.-handling-youtube-data-and-content
 */
const KEPT_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * `at`: milliseconds, or an ISO date.
 */
export function isFresh(at: number | string): boolean {
  return Date.now() - new Date(at).getTime() < KEPT_MS;
}

/**
 * A stored list of items with a time. Items that are too old go away, from the storage too.
 * The app saved some items without a time before, and those count from now.
 */
export function readFresh<T extends { at: number | string }>(key: string): T[] {
  const stored = readStored<T[]>(key);

  /**
   * The app saved the place in the song as an object before.
   */
  if (!Array.isArray(stored)) {
    if (stored) writeStored(key, []);

    return [];
  }

  const now = Date.now();
  const fresh = stored
    .map((item) => ({ ...item, at: (item.at as T["at"] | undefined) ?? now }))
    .filter((item) => isFresh(item.at));

  writeStored(key, fresh);

  return fresh;
}

interface Kept<V> {
  value: V;
  at: number;
}

/**
 * Data from YouTube by id, in localStorage, oldest first. An item goes away after 30 days,
 * or when the map has more than `max` items.
 */
export class FreshMap<V> {
  #key: string;
  #max: number;
  #kept: Map<string, Kept<V>>;

  constructor(key: string, max = Infinity) {
    /**
     * The app saved items without a time before, and those count from now.
     */
    const now = Date.now();
    const stored = readStored<[string, V, number?][]>(key) ?? [];

    this.#key = key;
    this.#max = max;
    this.#kept = trackedMap(
      stored
        .filter(([, , at = now]) => isFresh(at))
        .map(([id, value, at = now]): [string, Kept<V>] => [id, { value, at }]),
    );

    if (stored.length) this.#save();
  }

  get(id: string): V | undefined {
    const kept = this.#kept.get(id);

    return kept && isFresh(kept.at) ? kept.value : undefined;
  }

  set(id: string, value: V) {
    this.update([[id, value]]);
  }

  /**
   * Many changes with one save. `undefined` deletes the item.
   */
  update(changes: Iterable<readonly [string, V | undefined]>) {
    const at = Date.now();

    for (const [id, value] of changes) {
      this.#kept.delete(id);
      if (value !== undefined) this.#kept.set(id, { value, at });
    }

    for (const [id, kept] of Array.from(this.#kept)) {
      if (this.#kept.size <= this.#max && isFresh(kept.at)) break;

      this.#kept.delete(id);
    }

    this.#save();
  }

  /**
   * The ids of the oldest items that are at least `age` milliseconds old.
   */
  olderThan(age: number, count: number): string[] {
    const before = Date.now() - age;

    return Array.from(this.#kept)
      .filter(([, kept]) => kept.at <= before)
      .slice(0, count)
      .map(([id]) => id);
  }

  clear() {
    this.#kept.clear();
    this.#save();
  }

  #save() {
    writeStored(
      this.#key,
      Array.from(this.#kept, ([id, { value, at }]) => [id, value, at]),
    );
  }
}
