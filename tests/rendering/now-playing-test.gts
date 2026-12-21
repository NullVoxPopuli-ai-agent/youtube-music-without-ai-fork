import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { NowPlaying } from "#components/now-playing.gts";

import type { TestContext } from "@ember/test-helpers";
import type AccountService from "#services/account.ts";
import type RadioService from "#services/radio.ts";

/**
 * A song from a " - Topic" channel plays, so the Song version is on.
 */
function play(context: TestContext) {
  const radio = context.owner.lookup("service:radio") as RadioService;

  radio.know([
    { id: "abcdefghijk", title: "Hold On Tight", author: "aespa - Topic", thumbnail: undefined },
  ]);
  radio.queue = ["abcdefghijk"];
  radio.index = 0;
}

/**
 * The offset sizes, because the test page shows the app at half its size.
 */
function overflow() {
  const now = document.querySelector<HTMLElement>("[data-test-now-playing]");

  return (now?.scrollHeight ?? 0) - (now?.clientHeight ?? 0);
}

module("Rendering | now playing", function (hooks) {
  setupRenderingTest(hooks);

  test("the screen is at least 200 by 200 pixels in a small tile", async function (assert) {
    await render(
      <template>
        <div style="inline-size: 120px; block-size: 120px;">
          <NowPlaying />
        </div>
      </template>,
    );

    const screen = document.querySelector<HTMLElement>("[data-test-screen]");

    assert.true((screen?.offsetWidth ?? 0) >= 200, `width is ${screen?.offsetWidth}`);
    assert.true((screen?.offsetHeight ?? 0) >= 200, `height is ${screen?.offsetHeight}`);
  });

  test("a tall tile shows the Song and Video switch above the video", async function (assert) {
    play(this);

    await render(
      <template>
        <div style="inline-size: 345px; block-size: 600px;">
          <NowPlaying />
        </div>
      </template>,
    );

    const song = document.querySelector<HTMLElement>("[data-test-version='song']");
    const screen = document.querySelector<HTMLElement>("[data-test-screen]");

    assert.dom(song).isVisible();
    assert.true((song?.offsetTop ?? 0) < (screen?.offsetTop ?? 0), "the switch is above the video");
    assert.true(overflow() <= 0, `overflow is ${overflow()}px`);
  });

  test("a short tile fits, with the switch under the buttons", async function (assert) {
    play(this);

    await render(
      <template>
        <div style="inline-size: 345px; block-size: 400px;">
          <NowPlaying />
        </div>
      </template>,
    );

    const song = document.querySelector<HTMLElement>("[data-test-version='song']");
    const button = document.querySelector<HTMLElement>("[data-test-play-pause]");

    assert.dom(song).isVisible();
    assert.true(
      (song?.getBoundingClientRect().top ?? 0) > (button?.getBoundingClientRect().bottom ?? 0),
      "the switch is under the buttons",
    );
    assert.true(overflow() <= 0, `overflow is ${overflow()}px`);
  });

  test("a shorter tile fits, with no switch", async function (assert) {
    play(this);

    await render(
      <template>
        <div style="inline-size: 345px; block-size: 360px;">
          <NowPlaying />
        </div>
      </template>,
    );

    assert.dom("[data-test-version='song']").isNotVisible();
    assert.dom("[data-test-play-pause]").isVisible();
    assert.true(overflow() <= 0, `overflow is ${overflow()}px`);
  });

  test("the ⋮ menu switches to the other version", async function (assert) {
    play(this);

    const account = this.owner.lookup("service:account") as AccountService;

    Object.defineProperty(account, "configured", { value: true });

    await render(<template><NowPlaying /></template>);
    await click("[data-test-song-menu]");

    assert.dom("[data-test-menu-version='video']").hasText("Switch to video");
  });
});
