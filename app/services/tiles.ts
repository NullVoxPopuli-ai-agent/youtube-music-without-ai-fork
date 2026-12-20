import { trackedSet } from "@ember/reactive/collections";
import Service from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

/**
 * A new key, because the tiles changed: Home and Up next can hide now, and the Library is three tiles.
 */
const STORAGE_KEY = "radio-filter/shown-tiles-2";

/**
 * The tiles that the header shows and hides. Now playing always shows. Each artist and album has
 * its own tile, which the browse service keeps.
 * The order is the order of the header buttons, and of the tiles on a phone.
 */
export const OPTIONAL_TILES = [
  "search",
  "home",
  "up-next",
  "playlists",
  "liked",
  "artists",
  "history",
  "skipped",
  "stats",
  "block-list",
] as const;

export type OptionalTile = (typeof OPTIONAL_TILES)[number];

export const LIBRARY_TILES: readonly OptionalTile[] = ["playlists", "liked", "artists"];

const SHOWN_AT_FIRST: OptionalTile[] = ["home", "up-next"];

/**
 * Which optional tiles show.
 */
export default class TilesService extends Service {
  #shown = trackedSet<OptionalTile>(readStored<OptionalTile[]>(STORAGE_KEY) ?? SHOWN_AT_FIRST);

  shows = (tile: OptionalTile) => this.#shown.has(tile);

  toggle = (tile: OptionalTile) => {
    if (this.#shown.has(tile)) {
      this.hide(tile);
    } else {
      this.show(tile);
    }
  };

  show = (tile: OptionalTile) => {
    this.#shown.add(tile);
    this.#save();
  };

  hide = (tile: OptionalTile) => {
    this.#shown.delete(tile);
    this.#save();
  };

  #save() {
    writeStored(STORAGE_KEY, Array.from(this.#shown));
  }
}
