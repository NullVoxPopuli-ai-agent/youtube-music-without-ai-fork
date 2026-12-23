import Service, { service } from "@ember/service";

import { FreshMap } from "#utils/fresh-storage.ts";

import type AccountService from "#services/account.ts";
import type { Rating } from "#utils/google.ts";

const STORAGE_KEY = "radio-filter/ratings";

/**
 * YouTube gives 50 ratings in one call.
 */
const RATINGS_IN_CALL = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Only likes and dislikes are saved.
 */
function savedOf(rating: Rating | undefined): Rating | undefined {
  return rating === "none" ? undefined : rating;
}

/**
 * Likes and dislikes that the user gives by hand, on the YouTube account.
 * The radio skips songs that the user disliked, so this browser keeps them too.
 * A rating stays for 30 days after YouTube last gave it. Songs that play with a sign-in renew them.
 */
export default class RatingsService extends Service {
  @service declare account: AccountService;

  #known = new FreshMap<Rating>(STORAGE_KEY);

  /**
   * The rating that this browser knows. Lists and the Now playing buttons read this.
   */
  known(id: string): Rating | undefined {
    return this.#known.get(id);
  }

  /**
   * Asks YouTube for the rating of a song, for example when it starts to play.
   * It costs 1 quota unit, so lists do not call it. Without a sign-in, it does nothing.
   * The same call renews the oldest ratings of this browser, before they are 30 days old.
   */
  refresh = async (id: string) => {
    if (!this.account.signedIn) return;

    const old = this.#known.olderThan(DAY_MS, RATINGS_IN_CALL).filter((known) => known !== id);
    const ids = [id].concat(old).slice(0, RATINGS_IN_CALL);
    const ratings = await this.account.ratingsOf(ids);

    /**
     * A sign-out during the call deleted the ratings.
     */
    if (!this.account.signedIn) return;

    this.#known.update(ids.map((each) => [each, savedOf(ratings.get(each))]));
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

  clear() {
    this.#known.clear();
  }

  #set(id: string, rating: Rating | undefined) {
    this.#known.update([[id, savedOf(rating)]]);
  }
}
