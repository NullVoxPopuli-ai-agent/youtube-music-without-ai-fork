import { click, render, settled } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { SongCredits } from "#components/song-credits.gts";
import { CreditsPage } from "#utils/browse-pages.ts";

import type BrowseService from "#services/browse.ts";

module("Rendering | song credits", function (hooks) {
  setupRenderingTest(hooks);

  test("YouTube's credits come first, and MusicBrainz adds people and roles", async function (assert) {
    const browse = this.owner.lookup("service:browse") as BrowseService;
    const page = new CreditsPage(
      browse,
      { id: "4D7u5KF7SP8", title: "Get Lucky" },
      {
        youtube: {
          title: "Get Lucky",
          artists: ["Daft Punk", "Pharrell Williams"],
          album: "Random Access Memories",
          released: "2013-05-20",
          credits: [{ name: "Paul Jackson Jr.", roles: ["Guitar"] }],
        },
        musicBrainz: {
          id: "833f00e1-781f-4edd-90e4-e52712618862",
          url: "https://musicbrainz.org/recording/833f00e1-781f-4edd-90e4-e52712618862",
          title: "Get Lucky",
          firstReleased: "2013-05-17",
          isrcs: ["USQX91300108"],
          credits: [
            { name: "Paul Jackson, Jr.", roles: ["Guitar"] },
            { name: "Nathan East", roles: ["Bass guitar"] },
          ],
        },
      },
    );

    await render(<template><SongCredits @page={{page}} /></template>);

    assert.dom("h3").hasText("Get Lucky");
    assert.dom("[data-test-credits-released]").hasText("2013-05-20");
    assert.deepEqual(
      Array.from(document.querySelectorAll("[data-test-credit]"), (row) =>
        row.textContent?.replace(/\s+/g, " ").trim(),
      ),
      ["Paul Jackson Jr. Guitar", "Nathan East Bass guitar"],
    );
    assert.dom("a[href^='https://musicbrainz.org/recording/']").hasText("Get Lucky");
  });

  test("a song that MusicBrainz matched before shows its credits without a call", async function (assert) {
    const saved = Object.entries<string>(localStorage);
    const fetch = window.fetch.bind(window);

    localStorage.setItem(
      "radio-filter/musicbrainz",
      JSON.stringify([
        [
          "4D7u5KF7SP8",
          {
            id: "833f00e1-781f-4edd-90e4-e52712618862",
            url: "https://musicbrainz.org/recording/833f00e1-781f-4edd-90e4-e52712618862",
            title: "Get Lucky",
            isrcs: [],
            credits: [{ name: "Nathan East", roles: ["Bass guitar"] }],
          },
        ],
      ]),
    );

    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : input.toString();

      if (url.includes("musicbrainz.org")) assert.step("musicbrainz call");

      return fetch(input, init);
    };

    try {
      const browse = this.owner.lookup("service:browse") as BrowseService;
      const page = new CreditsPage(browse, { id: "4D7u5KF7SP8", title: "Get Lucky" });

      await render(<template><SongCredits @page={{page}} /></template>);
      await click("[data-test-load-page]");
      await page.musicBrainz;
      await settled();

      assert.dom("[data-test-credit]").hasText("Nathan East Bass guitar");
      assert.verifySteps([]);
    } finally {
      window.fetch = fetch;
      localStorage.clear();

      for (const [key, value] of saved) localStorage.setItem(key, value);
    }
  });
});
