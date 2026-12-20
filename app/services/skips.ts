import { tracked } from "@glimmer/tracking";
import { trackedArray } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

import type BlocklistService from "#services/blocklist.ts";
import type RatingsService from "#services/ratings.ts";
import type { Song } from "#utils/youtube.ts";
import type { ZoundhubArtist } from "#utils/zoundhub.ts";

/**
 * The key of the list from before the radio stopped sending dislikes by itself.
 * The old entries are still skipped songs, so the list keeps them.
 */
const STORAGE_KEY = "radio-filter/dislikes";

interface StoredSkip {
  song: Song;
  artist: ZoundhubArtist;
  at: string;
  /**
   * Old entries have `state`, and `"undone"` is the one that still counts.
   */
  undone?: boolean;
  state?: string;
}

export class Skip {
  /**
   * The user said that the artist does not make AI music.
   */
  @tracked undone: boolean;

  song: Song;
  artist: ZoundhubArtist;
  at: string;

  constructor(stored: StoredSkip) {
    this.song = stored.song;
    this.artist = stored.artist;
    this.at = stored.at;
    this.undone = stored.undone ?? stored.state === "undone";
  }

  toJSON(): StoredSkip {
    return { song: this.song, artist: this.artist, at: this.at, undone: this.undone };
  }
}

/**
 * The songs that the radio skipped because of the Zoundhub list, newest first.
 * Skipping costs no API quota. A dislike on YouTube is a choice of the user, with the thumbs down.
 */
export default class SkipsService extends Service {
  @service declare blocklist: BlocklistService;
  @service declare ratings: RatingsService;

  entries = trackedArray<Skip>(
    (readStored<StoredSkip[]>(STORAGE_KEY) ?? []).map((stored) => new Skip(stored)),
  );

  has(id: string) {
    return this.entries.some((entry) => entry.song.id === id);
  }

  add(song: Song, artist: ZoundhubArtist) {
    if (this.has(song.id)) return;

    this.entries.unshift(new Skip({ song, artist, at: new Date().toISOString() }));
    this.#save();
  }

  /**
   * Stops the radio from skipping the artist, and takes back a dislike of the song.
   */
  undo = async (entry: Skip) => {
    this.blocklist.allow(entry.artist);
    entry.undone = true;
    this.#save();

    if (this.ratings.known(entry.song.id) === "dislike") {
      await this.ratings.rate(entry.song.id, "none");
    }
  };

  clear = () => {
    this.entries.length = 0;
    this.#save();
  };

  #save() {
    writeStored(STORAGE_KEY, this.entries);
  }
}
