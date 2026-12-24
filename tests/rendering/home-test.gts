import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { Home } from "#components/home.gts";

import type HomeService from "#services/home.ts";
import type SearchService from "#services/search.ts";

/**
 * A cover that loads: a missing file would turn into an empty box.
 */
const COVER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

module("Rendering | home", function (hooks) {
  setupRenderingTest(hooks);

  test("a Discover card searches YouTube for its song", async function (assert) {
    const home = this.owner.lookup("service:home") as HomeService;
    const search = this.owner.lookup("service:search") as SearchService;

    search.account.ensureSignedIn = () => Promise.resolve();

    search.account.search = (query) => {
      assert.step(`search ${query}`);

      return Promise.resolve({ songs: [], artists: [], albums: [] });
    };

    home.discover = Promise.resolve({
      from: "week",
      songs: [
        { title: "SWIM", artist: "BTS", cover: COVER },
        { title: "Golden", artist: "HUNTR/X" },
      ],
    });

    await render(<template><Home /></template>);

    assert.dom("[data-test-popular-card]").exists({ count: 2 });
    assert.dom("[data-test-popular-card='SWIM'] img").hasAttribute("src", COVER);

    await click("[data-test-popular-card='Golden']");

    assert.verifySteps(["search HUNTR/X Golden"]);
  });

  test("a ListenBrainz error shows on the Discover shelf", async function (assert) {
    const home = this.owner.lookup("service:home") as HomeService;

    home.discover = Promise.reject(new Error("ListenBrainz did not answer (502)."));

    await render(<template><Home /></template>);

    assert.dom("[role='alert']").hasText("ListenBrainz did not answer (502).");
  });

  test("a Discover list from the history says so", async function (assert) {
    const home = this.owner.lookup("service:home") as HomeService;

    home.discover = Promise.resolve({
      from: "history",
      songs: [{ title: "Africa", artist: "Toto" }],
    });

    await render(<template><Home /></template>);

    assert.dom("[data-test-discover-from='history']").includesText("Songs like the ones you play");
    assert.dom("[data-test-popular-card]").exists({ count: 1 });
  });
});
