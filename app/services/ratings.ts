import { trackedMap } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import type AccountService from "#services/account.ts";
import type { Rating } from "#utils/google.ts";

/**
 * Likes and dislikes that the user gives by hand, on the YouTube account.
 */
export default class RatingsService extends Service {
  @service declare account: AccountService;

  #known = trackedMap<string, Rating>();

  /**
   * One read for each song and token, because a new sign-in can be another account.
   */
  #reads = new Map<string, Promise<Rating>>();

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
            if (!this.#known.has(id)) this.#known.set(id, rating);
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

    this.#known.set(id, rating);

    try {
      await this.account.rate(id, rating);
    } catch (error) {
      if (before) {
        this.#known.set(id, before);
      } else {
        this.#known.delete(id);
      }

      throw error;
    }
  }
}
