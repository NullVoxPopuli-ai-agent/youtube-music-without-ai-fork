import { trackedArray } from "@ember/reactive/collections";
import Service from "@ember/service";

import { isFresh } from "#utils/fresh-storage.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type Owner from "@ember/owner";

const STORAGE_KEY = "radio-filter/mixes";

export interface SavedMix {
  list: string;
  title: string;
  /**
   * When YouTube gave the title. Mixes from before the app saved this get a new title.
   */
  at?: number;
}

interface OEmbed {
  title?: string;
}

function plainTitleOf(list: string): string {
  return list.startsWith("RDTMAK") ? "Your mix" : "Playlist";
}

/**
 * Playlist links that the user pasted, such as a Discover Mix, for one click on Home.
 * YouTube's API cannot read the personal mixes of YouTube Music, but their links play.
 */
export default class MixesService extends Service {
  entries = trackedArray<SavedMix>(readStored<SavedMix[]>(STORAGE_KEY) ?? []);

  /**
   * The link is the user's own, so it stays. Its title is from YouTube, so it goes after 30 days,
   * and the app asks for it again.
   */
  constructor(owner: Owner) {
    super(owner);

    const old = this.entries.filter(({ at }) => !at || !isFresh(at)).map(({ list }) => list);

    if (!old.length) return;

    this.entries.forEach(({ list }, index) => {
      if (old.includes(list)) {
        this.entries[index] = { list, title: plainTitleOf(list), at: Date.now() };
      }
    });
    this.#save();

    for (const list of old) void this.#nameAgain(list);
  }

  /**
   * Keeps the link, first with a plain name, then with the title of a public playlist.
   */
  save = async (list: string) => {
    if (this.entries.some((mix) => mix.list === list)) return;

    this.entries.unshift({ list, title: plainTitleOf(list), at: Date.now() });
    this.#save();

    await this.#nameAgain(list);
  };

  clear() {
    this.entries.length = 0;
    this.#save();
  }

  async #nameAgain(list: string) {
    const title = await titleOf(list);

    if (!title) return;

    const index = this.entries.findIndex((entry) => entry.list === list);

    if (index >= 0) {
      this.entries[index] = { list, title, at: Date.now() };
      this.#save();
    }
  }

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
