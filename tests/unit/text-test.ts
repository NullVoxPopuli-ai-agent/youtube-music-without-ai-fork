import { module, test } from "qunit";

import { textOf } from "#utils/google.ts";

module("Unit | text of a search title", function () {
  test("entities become the characters that they stand for", function (assert) {
    assert.strictEqual(textOf("Sun &amp; Moon (Original Mix)"), "Sun & Moon (Original Mix)");
    assert.strictEqual(textOf("We&#39;re All We Need"), "We're All We Need");
    assert.strictEqual(textOf("Above & Beyond"), "Above & Beyond");
  });

  test("escaped markup stays text", function (assert) {
    assert.strictEqual(
      textOf("&lt;img src=x onerror=alert(1)&gt; Song"),
      "<img src=x onerror=alert(1)> Song",
    );
  });
});
