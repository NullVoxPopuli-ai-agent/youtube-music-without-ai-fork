import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { PolicyGate } from "#components/policy-gate.gts";
import { POLICY_DATE } from "#services/policy.ts";

const KEY = "radio-filter/accepted-policy";

module("Rendering | policy gate", function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function () {
    localStorage.removeItem(KEY);
  });

  hooks.afterEach(function () {
    localStorage.removeItem(KEY);
  });

  test("Accept shows the app, and the browser remembers it", async function (assert) {
    await render(
      <template>
        <PolicyGate><p data-test-app>The app</p></PolicyGate>
      </template>,
    );

    assert.dom("[data-test-app]").doesNotExist();

    await click("[data-test-accept-policy]");

    assert.dom("[data-test-policy-gate]").doesNotExist();
    assert.dom("[data-test-app]").hasText("The app");
    assert.strictEqual(localStorage.getItem(KEY), JSON.stringify(POLICY_DATE));
  });

  test("an accept of an older policy asks again", async function (assert) {
    localStorage.setItem(KEY, JSON.stringify("2000-01-01"));

    await render(
      <template>
        <PolicyGate><p data-test-app>The app</p></PolicyGate>
      </template>,
    );

    assert.dom("[data-test-policy-gate]").exists();
    assert.dom("[data-test-app]").doesNotExist();
  });
});
