import { trackedSet } from "@ember/reactive/collections";
import Service from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

const STORAGE_KEY = "radio-filter/flags";

/**
 * Songs that the user marked as "suspected AI".
 * A flag changes nothing in the radio. It is a note, so the user can decide
 * before the song plays: a thumbs down skips it, or the flag comes off.
 */
export default class FlagsService extends Service {
  #flagged = trackedSet<string>(readStored<string[]>(STORAGE_KEY) ?? []);

  has(id: string) {
    return this.#flagged.has(id);
  }

  clear() {
    this.#flagged.clear();
    writeStored(STORAGE_KEY, []);
  }

  toggle = (id: string) => {
    if (this.#flagged.has(id)) {
      this.#flagged.delete(id);
    } else {
      this.#flagged.add(id);
    }

    writeStored(STORAGE_KEY, Array.from(this.#flagged));
  };
}
