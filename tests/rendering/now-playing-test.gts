import { render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { NowPlaying } from "#components/now-playing.gts";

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

    /**
     * The offset sizes, because the test page shows the app at half its size.
     */
    const screen = document.querySelector<HTMLElement>("[data-test-screen]");

    assert.true((screen?.offsetWidth ?? 0) >= 200, `width is ${screen?.offsetWidth}`);
    assert.true((screen?.offsetHeight ?? 0) >= 200, `height is ${screen?.offsetHeight}`);
  });
});
