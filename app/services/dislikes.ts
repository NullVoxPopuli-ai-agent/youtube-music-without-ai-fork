import { tracked } from "@glimmer/tracking";
import { trackedArray } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";
import { waitForPromise } from "@ember/test-waiters";

import { SignInRequired } from "#utils/google.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type BlocklistService from "#services/blocklist.ts";
import type { Song } from "#utils/youtube.ts";
import type { ZoundhubArtist } from "#utils/zoundhub.ts";

const STORAGE_KEY = "radio-filter/dislikes";

/**
 * - `waiting`: not sent, because nobody is signed in
 * - `sent`: YouTube has the dislike
 * - `failed`: YouTube refused it, see `error`
 * - `undone`: the user took the dislike back, and the artist off the list
 */
export type DislikeState = "waiting" | "sending" | "sent" | "failed" | "undone";

interface StoredDislike {
  song: Song;
  artist: ZoundhubArtist;
  at: string;
  state: DislikeState;
}

export class Dislike {
  @tracked state: DislikeState;
  @tracked error: string | undefined;

  song: Song;
  artist: ZoundhubArtist;
  at: string;

  constructor(stored: StoredDislike) {
    this.song = stored.song;
    this.artist = stored.artist;
    this.at = stored.at;
    /**
     * A send that a reload cut off never finished.
     */
    this.state = stored.state === "sending" ? "waiting" : stored.state;
  }

  toJSON(): StoredDislike {
    return { song: this.song, artist: this.artist, at: this.at, state: this.state };
  }
}

/**
 * The songs that the radio skipped, newest first, and their dislikes on YouTube.
 */
export default class DislikesService extends Service {
  @service declare account: AccountService;
  @service declare blocklist: BlocklistService;

  entries = trackedArray<Dislike>(
    (readStored<StoredDislike[]>(STORAGE_KEY) ?? []).map((stored) => new Dislike(stored)),
  );

  get waiting() {
    return this.entries.filter((entry) => entry.state === "waiting");
  }

  has(id: string) {
    return this.entries.some((entry) => entry.song.id === id);
  }

  add(song: Song, artist: ZoundhubArtist) {
    if (this.has(song.id)) return;

    const entry = new Dislike({ song, artist, at: new Date().toISOString(), state: "waiting" });

    this.entries.unshift(entry);
    this.#save();

    if (this.account.signedIn) void waitForPromise(this.#send(entry));
  }

  signInAndSend = async () => {
    this.account.signIn();

    try {
      await this.account.signingIn;
    } catch {
      /**
       * The sign-in button shows the error.
       */
      return;
    }

    await this.sendWaiting();
  };

  sendWaiting = async () => {
    for (const entry of this.waiting) {
      if (!this.account.signedIn) return;

      await this.#send(entry);
    }
  };

  /**
   * Takes the dislike back on YouTube, and stops the radio from skipping the artist.
   */
  undo = async (entry: Dislike) => {
    this.blocklist.allow(entry.artist);

    if (entry.state === "sent") {
      try {
        await this.account.rate(entry.song.id, "none");
      } catch (error) {
        entry.error = (error as Error).message;

        return;
      }
    }

    entry.state = "undone";
    entry.error = undefined;
    this.#save();
  };

  clear = () => {
    this.entries.length = 0;
    this.#save();
  };

  async #send(entry: Dislike) {
    entry.state = "sending";

    try {
      await this.account.rate(entry.song.id, "dislike");
      entry.state = "sent";
      entry.error = undefined;
    } catch (error) {
      entry.state = error instanceof SignInRequired ? "waiting" : "failed";
      entry.error = (error as Error).message;
    }

    this.#save();
  }

  #save() {
    writeStored(STORAGE_KEY, this.entries);
  }
}
