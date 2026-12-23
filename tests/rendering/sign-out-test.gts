import { click, render, waitFor } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { AccountButton } from "#components/account-button.gts";
import { SignOutDialog } from "#components/sign-out-dialog.gts";

import type AccountService from "#services/account.ts";

const SONG = { id: "aaaaaaaaaaa", title: "First", author: "Rick Astley - Topic" };

/**
 * What the app saved, as JSON values.
 */
function dataAboutSongs(at: number) {
  return {
    history: [{ song: SONG, at: new Date(at).toISOString() }],
    dislikes: [{ song: SONG, at: new Date(at).toISOString() }],
    ratings: [[SONG.id, "dislike", at]],
    flags: [SONG.id],
    mixes: [{ list: "RDTMAKaaaaaaaaaa", title: "Your mix", at }],
    "browse-pages": [{ kind: "album", ref: { list: "OLAK5uy_a", title: "Album" }, at }],
    albums: [[SONG.id, { list: "OLAK5uy_a", title: "Album" }, at]],
    "topic-channels": [["rick astley", "UCaaaaaaaaaaaaaaaaaaaaaa", at]],
    versions: [[SONG.id, "bbbbbbbbbbb", at]],
    musicbrainz: [[SONG.id, null]],
  };
}

function stored(name: string) {
  return JSON.parse(localStorage.getItem(`radio-filter/${name}`) ?? "null") as unknown;
}

module("Rendering | sign out", function (hooks) {
  setupRenderingTest(hooks);

  let saved: [string, string][] = [];
  const data = dataAboutSongs(Date.now());

  hooks.beforeEach(async function () {
    saved = Object.entries<string>(localStorage);
    localStorage.clear();

    for (const [name, value] of Object.entries(data)) {
      localStorage.setItem(`radio-filter/${name}`, JSON.stringify(value));
    }

    localStorage.setItem("radio-filter/allowed-artists", JSON.stringify(["an-artist"]));

    const account = this.owner.lookup("service:account") as AccountService;

    account.token = "token";

    /**
     * The real one asks Google to revoke the token.
     */
    account.signOut = () => (account.token = undefined);

    await render(
      <template>
        <AccountButton />
        <SignOutDialog />
      </template>,
    );
    await click(".sign-out button, [class*='sign-out'] button");
    await waitFor("[data-test-sign-out-dialog][open]");
  });

  hooks.afterEach(function () {
    localStorage.clear();
    for (const [key, value] of saved) localStorage.setItem(key, value);
  });

  test("Sign out says what it deletes, and deletes it", async function (assert) {
    assert.dom("[data-test-sign-out-dialog]").includesText("Skipped songs and stats");

    await click("[data-test-confirm-sign-out]");

    assert.dom("[data-test-sign-out-dialog][open]").doesNotExist();
    assert.false((this.owner.lookup("service:account") as AccountService).signedIn, "signed out");

    for (const name of Object.keys(data)) assert.deepEqual(stored(name), [], name);

    assert.deepEqual(stored("allowed-artists"), ["an-artist"], "the allowed artists stay");
  });

  test("Cancel keeps the sign-in and the data", async function (assert) {
    await click("[data-test-cancel-sign-out]");

    assert.dom("[data-test-sign-out-dialog][open]").doesNotExist();
    assert.true((this.owner.lookup("service:account") as AccountService).signedIn);
    assert.deepEqual(stored("history"), data.history);
  });
});
