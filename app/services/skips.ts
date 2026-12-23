import { tracked } from "@glimmer/tracking";
import { trackedArray } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { isFresh, readFresh } from "#utils/fresh-storage.ts";
import { writeStored } from "#utils/storage.ts";

import type BlocklistService from "#services/blocklist.ts";
import type RatingsService from "#services/ratings.ts";
import type { ListedArtist } from "#utils/ammit.ts";
import type { Song } from "#utils/youtube.ts";

/**
 * The key of the list from before the radio stopped sending dislikes by itself.
 * The old entries are still skipped songs, so the list keeps them.
 */
const STORAGE_KEY = "radio-filter/dislikes";

interface StoredSkip {
  song: Song;
  /**
   * The listed artist, or nothing for a song that the radio skipped for its title,
   * or because it is Made for Kids.
   */
  artist?: ListedArtist;
  kids?: boolean;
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
  artist: ListedArtist | undefined;
  kids: boolean;
  at: string;

  constructor(stored: StoredSkip) {
    this.song = stored.song;
    this.artist = stored.artist;
    this.kids = stored.kids ?? false;
    this.at = stored.at;
    this.undone = stored.undone ?? stored.state === "undone";
  }

  /**
   * Why the radio skipped a song that is not by a listed artist.
   */
  get reason() {
    return this.kids ? "made for kids" : "nightcore";
  }

  toJSON(): StoredSkip {
    return {
      song: this.song,
      artist: this.artist,
      kids: this.kids,
      at: this.at,
      undone: this.undone,
    };
  }
}

/**
 * The songs that the radio skipped because of the Ammit list or the title, in the last 30 days,
 * newest first.
 * Skipping costs no API quota. A dislike on YouTube is a choice of the user, with the thumbs down.
 */
export default class SkipsService extends Service {
  @service declare blocklist: BlocklistService;
  @service declare ratings: RatingsService;

  entries = trackedArray<Skip>(
    readFresh<StoredSkip>(STORAGE_KEY).map((stored) => new Skip(stored)),
  );

  has(id: string) {
    return this.entries.some((entry) => entry.song.id === id);
  }

  add(song: Song, artist: ListedArtist | undefined, { kids = false } = {}) {
    if (this.has(song.id)) return;

    this.entries.unshift(new Skip({ song, artist, kids, at: new Date().toISOString() }));

    const old = this.entries.findIndex((entry) => !isFresh(entry.at));

    if (old >= 0) this.entries.length = old;
    this.#save();
  }

  /**
   * Stops the radio from skipping the artist, and takes back a dislike of the song.
   */
  undo = async (entry: Skip) => {
    if (entry.artist) this.blocklist.allow(entry.artist);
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
