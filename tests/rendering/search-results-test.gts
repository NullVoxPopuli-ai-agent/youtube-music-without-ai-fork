import { click, render, waitFor } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { SearchResults } from "#components/search-results.gts";

import type SearchService from "#services/search.ts";
import type { Found } from "#utils/google.ts";

function track(id: string, title: string, channel: string): Found {
  return { kind: "track", id, title, channel, channelId: "UCsong", thumbnail: undefined };
}

module("Rendering | search results", function (hooks) {
  setupRenderingTest(hooks);

  test("more songs of the artist load only from a click, with a loading animation", async function (assert) {
    const search = this.owner.lookup("service:search") as SearchService;
    const songs = Promise.withResolvers<Found[]>();
    const artist: Found = {
      kind: "artist",
      id: "UCsong",
      channelId: "UCsong",
      title: "Rick Astley",
      channel: "Rick Astley - Topic",
      thumbnail: undefined,
    };

    search.account.ensureSignedIn = () => Promise.resolve();

    search.account.channelSongs = () => {
      assert.step("search the channel");

      return songs.promise;
    };

    search.searched = ["track"];
    search.results = Promise.resolve({
      songs: [track("aaaaaaaaaaa", "First", "Rick Astley - Topic")],
      albums: [],
      artists: [artist],
    });
    search.songs.know([
      { id: "aaaaaaaaaaa", title: "First", author: "Rick", thumbnail: undefined },
    ]);

    await render(<template><SearchResults /></template>);

    assert.verifySteps([], "the results alone cost no other search");

    /**
     * The click settles only when the request ends.
     */
    const clicked = click("[data-test-find-more]");

    await waitFor("[data-test-loading]");

    assert.verifySteps(["search the channel"]);
    assert.dom("[data-test-loading]").hasAttribute("aria-label", "Finding more songs…");
    assert.dom("[data-test-find-more]").doesNotExist();

    songs.resolve([
      track("aaaaaaaaaaa", "First", "Rick Astley - Topic"),
      track("ccccccccccc", "Third", "Rick Astley - Topic"),
    ]);
    await clicked;

    assert.dom("[data-test-loading]").doesNotExist();
    assert.dom("[data-test-more-songs] li").exists({ count: 1 });
    assert.dom("[data-test-more-songs]").includesText("Third");
  });
});
