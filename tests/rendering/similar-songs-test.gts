import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { SimilarSongs } from "#components/similar-songs.gts";
import { SimilarPage } from "#utils/browse-pages.ts";

import type BrowseService from "#services/browse.ts";
import type SearchService from "#services/search.ts";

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
          { id: "1", title: "Africa", artist: "Toto", album: "Toto IV" },
          { id: "2", title: "Tainted Love", artist: "Soft Cell" },
        ],
      },
    );

    await render(<template><SimilarSongs @page={{page}} /></template>);

    assert.dom("[data-test-similar-song]").exists({ count: 2 });
    assert.dom("[data-test-similar-song='1']").hasText("Africa Toto · Toto IV");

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
});
