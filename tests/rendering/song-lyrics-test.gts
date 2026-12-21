import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { SongLyrics } from "#components/song-lyrics.gts";
import { LyricsPage } from "#utils/browse-pages.ts";

import type { TestContext } from "@ember/test-helpers";
import type BrowseService from "#services/browse.ts";
import type RadioService from "#services/radio.ts";

const ID = "4D7u5KF7SP8";

function pageWith(context: TestContext, synced: string, duration = 370) {
  const browse = context.owner.lookup("service:browse") as BrowseService;

  return new LyricsPage(
    browse,
    { id: ID, title: "Get Lucky" },
    {
      versions: [
        {
          id: 1,
          title: "Get Lucky",
          artist: "Daft Punk",
          album: "Random Access Memories",
          duration,
          instrumental: false,
          plain: "Like the legend of the phoenix\nAll ends with beginnings",
          synced,
        },
      ],
    },
  );
}

/**
 * The song plays at this time, with no YouTube player: the radio's clock stands still.
 */
function play(context: TestContext, time: number) {
  const radio = context.owner.lookup("service:radio") as RadioService;

  radio.queue = [ID];
  radio.index = 0;
  radio.duration = 369;
  radio.time = time;

  return radio;
}

const SYNCED = "[00:07.00] Like the legend of the phoenix\n[00:19.00] All ends with beginnings";

module("Rendering | song lyrics", function (hooks) {
  setupRenderingTest(hooks);

  test("the line that is sung is marked, and a click on a line plays from it", async function (assert) {
    const radio = play(this, 8);
    const page = pageWith(this, SYNCED);

    await render(<template><SongLyrics @page={{page}} /></template>);

    assert.dom("[aria-current='true']").hasText("Like the legend of the phoenix");
    assert.dom("[data-test-lyrics-other-length]").doesNotExist();

    await click("[data-test-lyrics-synced] li:nth-child(2) button");

    assert.strictEqual(radio.time, 19);
    assert.dom("[aria-current='true']").hasText("All ends with beginnings");
  });

  test("lyrics timed to a recording of another length say so", async function (assert) {
    play(this, 0);

    const page = pageWith(this, SYNCED, 248);

    await render(<template><SongLyrics @page={{page}} /></template>);

    assert.dom("[data-test-lyrics-other-length]").includesText("4:08");
  });

  test("the lyrics of a song that does not play show without a time", async function (assert) {
    const page = pageWith(this, SYNCED);

    await render(<template><SongLyrics @page={{page}} /></template>);

    assert.dom("[data-test-lyrics-synced] button").doesNotExist();
    assert.dom("[data-test-lyrics-synced] li").exists({ count: 2 });
  });

  test("a song with no lyrics links to the home page of LRCLIB", async function (assert) {
    const browse = this.owner.lookup("service:browse") as BrowseService;
    const page = new LyricsPage(browse, { id: ID, title: "Get Lucky" }, { versions: [] });

    await render(<template><SongLyrics @page={{page}} /></template>);

    assert.dom("[data-test-lyrics-none]").hasText("LRCLIB has no lyrics for this song.");
    assert
      .dom("[data-test-site-link='LRCLIB']")
      .hasAttribute("href", "https://lrclib.net")
      .hasAttribute("target", "_blank");
  });
});
