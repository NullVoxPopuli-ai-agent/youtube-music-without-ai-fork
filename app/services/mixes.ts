import { trackedArray } from "@ember/reactive/collections";
import Service from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

const STORAGE_KEY = "radio-filter/mixes";

export interface SavedMix {
  list: string;
  title: string;
}

interface OEmbed {
  title?: string;
}

/**
 * Playlist links that the user pasted, such as a Discover Mix, for one click on Home.
 * YouTube's API cannot read the personal mixes of YouTube Music, but their links play.
 */
export default class MixesService extends Service {
  entries = trackedArray<SavedMix>(readStored<SavedMix[]>(STORAGE_KEY) ?? []);

  /**
   * Keeps the link, first with a plain name, then with the title of a public playlist.
   */
  save = async (list: string) => {
    if (this.entries.some((mix) => mix.list === list)) return;

    const mix = { list, title: list.startsWith("RDTMAK") ? "Your mix" : "Playlist" };

    this.entries.unshift(mix);
    this.#save();

    const title = await titleOf(list);

    if (!title) return;

    const index = this.entries.findIndex((entry) => entry.list === list);

    if (index >= 0) {
      this.entries[index] = { list, title };
      this.#save();
    }
  };

  remove = (list: string) => {
    const index = this.entries.findIndex((mix) => mix.list === list);

    if (index >= 0) this.entries.splice(index, 1);

    this.#save();
  };

  #save() {
    writeStored(STORAGE_KEY, this.entries);
  }
}

/**
 * oEmbed knows the titles of public playlists. A personal mix has none.
 */
async function titleOf(list: string): Promise<string | undefined> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/playlist?list=${list}`)}`;

  try {
    const response = await fetch(url);

    if (!response.ok) return undefined;

    return ((await response.json()) as OEmbed).title;
  } catch {
    return undefined;
  }
}
