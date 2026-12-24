import { fillIn, render, triggerEvent } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { StartForm } from "#components/start-form.gts";

import type SearchService from "#services/search.ts";

module("Rendering | start form", function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function (assert) {
    const search = this.owner.lookup("service:search") as SearchService;

    search.account.ensureSignedIn = () => Promise.resolve();

    search.account.search = (query) => {
      assert.step(`search ${query}`);

      return Promise.resolve({ songs: [], artists: [], albums: [] });
    };
  });

  test("text that is not a link searches YouTube", async function (assert) {
    await render(<template><StartForm /></template>);
    await fillIn("#song", "  daft punk get lucky ");
    await triggerEvent("form", "submit");

    assert.verifySteps(["search daft punk get lucky"]);
    assert.dom("#song-error").doesNotExist();
  });

  test("a link to another site is an error, not a search", async function (assert) {
    await render(<template><StartForm /></template>);

    for (const link of ["https://example.com/song", "example.com/song"]) {
      await fillIn("#song", link);
      await triggerEvent("form", "submit");

      assert.dom("#song-error").includesText("Paste a link to a song or a playlist");
    }

    assert.verifySteps([]);
  });
});
