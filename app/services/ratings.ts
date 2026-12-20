import { trackedMap } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type { Rating } from "#utils/google.ts";

const STORAGE_KEY = "radio-filter/ratings";

/**
 * Likes and dislikes that the user gives by hand, on the YouTube account.
 * The radio skips songs that the user disliked, so this browser keeps them too.
 */
export default class RatingsService extends Service {
  @service declare account: AccountService;

  #known = trackedMap<string, Rating>(readStored<[string, Rating][]>(STORAGE_KEY) ?? []);

  /**
   * One read for each song and token, because a new sign-in can be another account.
   */
  #reads = new Map<string, Promise<Rating>>();

  /**
   * The rating that this browser knows, with no call to YouTube.
   * For lists, where a call for each song costs too much quota.
   */
  known(id: string): Rating | undefined {
    return this.#known.get(id);
  }

  /**
   * The rating of a song, or `undefined` until YouTube tells it.
   * Without a sign-in, YouTube cannot tell it.
   */
  ratingOf(id: string): Rating | undefined {
    const known = this.#known.get(id);

    if (known) return known;

    const token = this.account.token;

    if (token) {
      const key = `${token}:${id}`;

      if (!this.#reads.has(key)) {
        const read = this.account.ratingOf(id);

        this.#reads.set(key, read);
        read.then(
          (rating) => {
            if (!this.#known.has(id)) this.#set(id, rating);
          },
          () => this.#reads.delete(key),
        );
      }
    }

    return undefined;
  }

  /**
   * Call it from a click: without a sign-in, it opens Google's sign-in window first.
   */
  async rate(id: string, rating: Rating) {
    if (!this.account.signedIn) {
      this.account.signIn();
      await this.account.signingIn;
    }

    const before = this.#known.get(id);

    this.#set(id, rating);

    try {
      await this.account.rate(id, rating);
    } catch (error) {
      this.#set(id, before);

      throw error;
    }
  }

  #set(id: string, rating: Rating | undefined) {
    if (rating === undefined || rating === "none") {
      this.#known.delete(id);
    } else {
      this.#known.set(id, rating);
    }

    writeStored(STORAGE_KEY, Array.from(this.#known));
  }
}
