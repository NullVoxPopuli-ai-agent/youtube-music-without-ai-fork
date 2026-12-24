import { visit, waitFor } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupApplicationTest } from "ember-qunit";

import { POLICY_DATE } from "#services/policy.ts";

import type AccountService from "#services/account.ts";
import type HomeService from "#services/home.ts";

const KEYS = {
  policy: "radio-filter/accepted-policy",
  tiles: "radio-filter/shown-tiles-2",
  token: "radio-filter/token",
};

module("Application | reload while signed in", function (hooks) {
  setupApplicationTest(hooks);

  let saved: [string, string | null][] = [];

  hooks.beforeEach(function () {
    saved = [
      [KEYS.policy, localStorage.getItem(KEYS.policy)],
      [KEYS.tiles, localStorage.getItem(KEYS.tiles)],
    ];
    localStorage.setItem(KEYS.policy, JSON.stringify(POLICY_DATE));
    localStorage.setItem(KEYS.tiles, JSON.stringify(["playlists"]));
    sessionStorage.setItem(
      KEYS.token,
      JSON.stringify({ token: "token", expiresAt: Date.now() + 60 * 60 * 1000 }),
    );
  });

  hooks.afterEach(function () {
    for (const [key, value] of saved) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }

    sessionStorage.removeItem(KEYS.token);
  });

  test("the open Playlists tile loads with the sign-in that the tab kept", async function (assert) {
    const account = this.owner.lookup("service:account") as AccountService;
    const home = this.owner.lookup("service:home") as HomeService;

    home.loadDiscover = () => {};

    account.playlists = () => {
      assert.step("load playlists");

      return Promise.resolve([
        { id: "PLaaaaaaaaaa", title: "Road trip", count: 12, thumbnail: undefined },
      ]);
    };

    await visit("/");
    await waitFor("[data-test-library='playlists'] li");

    assert.verifySteps(["load playlists"]);
    assert.dom("[data-test-library='playlists']").includesText("Road trip");
    assert.dom("[data-test-library-sign-in]").doesNotExist();
  });
});
