import { module, test } from "qunit";
import { setupTest } from "ember-qunit";

import { FreshMap, readFresh } from "#utils/fresh-storage.ts";

import type AccountService from "#services/account.ts";
import type RatingsService from "#services/ratings.ts";
import type { Rating } from "#utils/google.ts";

const KEY = "radio-filter/test-fresh";
const RATINGS = "radio-filter/ratings";
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number) {
  return Date.now() - days * DAY;
}

function stored(key: string) {
  return JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
}

module("Unit | data from YouTube goes away after 30 days", function (hooks) {
  setupTest(hooks);

  let saved: [string, string][] = [];

  hooks.beforeEach(function () {
    saved = Object.entries<string>(localStorage);
    localStorage.clear();
  });

  hooks.afterEach(function () {
    localStorage.clear();
    for (const [key, value] of saved) localStorage.setItem(key, value);
  });

  test("a list loses its old items, also in the storage", function (assert) {
    const fresh = { id: "fresh", at: new Date(daysAgo(29)).toISOString() };
    const old = { id: "old", at: new Date(daysAgo(31)).toISOString() };

    localStorage.setItem(KEY, JSON.stringify([fresh, old]));

    assert.deepEqual(readFresh(KEY), [fresh]);
    assert.deepEqual(stored(KEY), [fresh]);
  });

  test("a map loses its old items, and items without a time count from now", function (assert) {
    const at = daysAgo(29);

    localStorage.setItem(
      KEY,
      JSON.stringify([
        ["old", 1, daysAgo(31)],
        ["fresh", 2, at],
        ["untimed", 3],
      ]),
    );

    const map = new FreshMap<number>(KEY);

    assert.strictEqual(map.get("old"), undefined);
    assert.strictEqual(map.get("fresh"), 2);
    assert.strictEqual(map.get("untimed"), 3);

    const [first, second] = stored(KEY) as [string, number, number][];

    assert.deepEqual(first, ["fresh", 2, at]);
    assert.true((second?.[2] ?? 0) > daysAgo(1), "the item has a time now");
  });

  test("a map keeps its newest items", function (assert) {
    const map = new FreshMap<number>(KEY, 2);

    map.set("a", 1);
    map.set("b", 2);
    map.set("a", 3);
    map.set("c", 4);

    assert.strictEqual(map.get("b"), undefined);
    assert.strictEqual(map.get("a"), 3);
    assert.strictEqual(map.get("c"), 4);
  });

  test("the rating call of a song renews the older ratings", async function (assert) {
    localStorage.setItem(
      RATINGS,
      JSON.stringify([
        ["aaaaaaaaaaa", "dislike", daysAgo(29)],
        ["bbbbbbbbbbb", "like", daysAgo(20)],
        ["ccccccccccc", "like", daysAgo(0.5)],
      ]),
    );

    const account = this.owner.lookup("service:account") as AccountService;
    const ratings = this.owner.lookup("service:ratings") as RatingsService;

    account.token = "token";

    account.ratingsOf = (ids) => {
      assert.deepEqual(ids, ["ddddddddddd", "aaaaaaaaaaa", "bbbbbbbbbbb"]);

      return Promise.resolve(
        new Map<string, Rating>([
          ["ddddddddddd", "like"],
          ["aaaaaaaaaaa", "dislike"],
          ["bbbbbbbbbbb", "none"],
        ]),
      );
    };

    await ratings.refresh("ddddddddddd");

    assert.strictEqual(ratings.known("aaaaaaaaaaa"), "dislike");
    assert.strictEqual(ratings.known("bbbbbbbbbbb"), undefined);
    assert.strictEqual(ratings.known("ddddddddddd"), "like");

    const times = (stored(RATINGS) as [string, Rating, number][]).map(([, , at]) => at);

    assert.true(times.every((at) => at > daysAgo(1)));
  });
});
