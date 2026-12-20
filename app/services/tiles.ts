import { trackedSet } from "@ember/reactive/collections";
import Service from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

const STORAGE_KEY = "radio-filter/shown-tiles";

/**
 * The tiles that the toggles in the header show. The radio itself needs none of them.
 */
export const OPTIONAL_TILES = ["search", "library", "skipped", "stats", "block-list"] as const;

export type OptionalTile = (typeof OPTIONAL_TILES)[number];

/**
 * Which optional tiles show. All are hidden on the first visit.
 */
export default class TilesService extends Service {
  #shown = trackedSet<OptionalTile>(readStored<OptionalTile[]>(STORAGE_KEY) ?? []);

  shows = (tile: OptionalTile) => this.#shown.has(tile);

  toggle = (tile: OptionalTile) => {
    if (this.#shown.has(tile)) {
      this.#shown.delete(tile);
    } else {
      this.#shown.add(tile);
    }

    writeStored(STORAGE_KEY, Array.from(this.#shown));
  };

  show = (tile: OptionalTile) => {
    this.#shown.add(tile);
    writeStored(STORAGE_KEY, Array.from(this.#shown));
  };

  hide = (tile: OptionalTile) => {
    this.#shown.delete(tile);
    writeStored(STORAGE_KEY, Array.from(this.#shown));
  };
}
