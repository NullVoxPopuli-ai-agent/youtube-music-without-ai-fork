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
   * The rating that this browser knows. Lists and the Now playing buttons read this.
   */
  known(id: string): Rating | undefined {
    return this.#known.get(id);
  }

  /**
   * Asks YouTube for the rating of a song, for example when it starts to play.
   * It costs 1 quota unit, so lists do not call it. Without a sign-in, it does nothing.
   */
  refresh = async (id: string) => {
    if (!this.account.signedIn) return;

    const rating = await this.account.ratingOf(id);

    this.#set(id, rating);
  };

  /**
   * Call it from a click: without a sign-in, it opens Google's sign-in window first.
   */
  async rate(id: string, rating: Rating) {
    await this.account.ensureSignedIn();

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
