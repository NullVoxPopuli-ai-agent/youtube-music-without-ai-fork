import { trackedArray } from "@ember/reactive/collections";
import Service from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

import type { Song } from "#utils/youtube.ts";

const STORAGE_KEY = "radio-filter/history";

/**
 * Enough for a long day of music, and small for localStorage.
 */
const MAX_ENTRIES = 500;

export interface Played {
  song: Song;
  at: string;
}

/**
 * The songs that played, newest first, in this browser only.
 * Skipped songs are not here: they are in the skip history.
 */
export default class HistoryService extends Service {
  entries = trackedArray<Played>(readStored<Played[]>(STORAGE_KEY) ?? []);

  add(song: Song) {
    this.entries.unshift({ song, at: new Date().toISOString() });

    if (this.entries.length > MAX_ENTRIES) this.entries.length = MAX_ENTRIES;

    writeStored(STORAGE_KEY, this.entries);
  }

  clear = () => {
    this.entries.length = 0;
    writeStored(STORAGE_KEY, this.entries);
  };
}
