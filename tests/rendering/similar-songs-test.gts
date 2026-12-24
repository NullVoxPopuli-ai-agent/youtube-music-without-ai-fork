import { click, render, waitUntil } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { SimilarSongs } from "#components/similar-songs.gts";
import { SimilarPage } from "#utils/browse-pages.ts";

import type BrowseService from "#services/browse.ts";
import type SearchService from "#services/search.ts";

/**
 * A cover that loads: a missing file would turn into an empty box.
 */
const COVER = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

module("Rendering | similar songs", function (hooks) {
  setupRenderingTest(hooks);

  test("a click on a similar song searches YouTube for it", async function (assert) {
    const browse = this.owner.lookup("service:browse") as BrowseService;
    const search = this.owner.lookup("service:search") as SearchService;

    search.account.ensureSignedIn = () => Promise.resolve();

    search.account.search = (query) => {
      assert.step(`search ${query}`);

      return Promise.resolve({ songs: [], artists: [], albums: [] });
    };

    const page = new SimilarPage(
      browse,
      { id: "djV11Xbc914", title: "Take On Me" },
      {
        songs: [
          { id: "1", title: "Africa", artist: "Toto", album: "Toto IV", cover: COVER },
          { id: "2", title: "Tainted Love", artist: "Soft Cell" },
        ],
      },
    );

    await render(<template><SimilarSongs @page={{page}} /></template>);

    assert.dom("[data-test-similar-song]").exists({ count: 2 });
    assert.dom("[data-test-similar-song='1']").hasText("Africa Toto · Toto IV");
    assert.dom("[data-test-similar-song='1'] img").hasAttribute("src", COVER);
    assert.dom("[data-test-similar-song='2'] img").doesNotExist();

    await click("[data-test-similar-song='2']");

    assert.verifySteps(["search Soft Cell Tainted Love"]);
    assert.strictEqual(search.query, "Soft Cell Tainted Love");
  });

  test("a song that ListenBrainz knows nothing about says so", async function (assert) {
    const browse = this.owner.lookup("service:browse") as BrowseService;
    const page = new SimilarPage(browse, { id: "djV11Xbc914" }, { songs: [] });

    await render(<template><SimilarSongs @page={{page}} /></template>);

    assert
      .dom("[data-test-similar-none]")
      .hasText("ListenBrainz knows no similar songs for this song.");
  });

  test("a cover that does not load shows as an empty box", async function (assert) {
    const browse = this.owner.lookup("service:browse") as BrowseService;
    const page = new SimilarPage(
      browse,
      { id: "djV11Xbc914" },
      { songs: [{ id: "1", title: "Africa", artist: "Toto", cover: "/no-such-cover.jpg" }] },
    );

    await render(<template><SimilarSongs @page={{page}} /></template>);
    /**
     * The test server has no such file, so the browser fails to load it.
     */
    await waitUntil(() => !document.querySelector("[data-test-similar-song='1'] img"));

    assert.dom("[data-test-similar-song='1'] img").doesNotExist();
    assert
      .dom("[data-test-similar-song='1'] span.art, [data-test-similar-song='1'] span[class*='art']")
      .exists();
  });
});
