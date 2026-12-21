import { render, waitFor } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { UpNext } from "#components/up-next.gts";

import type AccountService from "#services/account.ts";
import type RadioService from "#services/radio.ts";

module("Rendering | up next", function (hooks) {
  setupRenderingTest(hooks);

  test("a read that waits for a sign-in asks for one, until it ends", async function (assert) {
    const account = this.owner.lookup("service:account") as AccountService;
    const signIn = Promise.withResolvers<void>();

    account.waitForSignIn = signIn.promise;

    const rendered = render(<template><UpNext /></template>);

    await waitFor("[data-test-sign-in-to-load]");
    assert.dom("[data-test-up-next]").doesNotContainText("Loading…");

    signIn.resolve();
    await rendered;

    assert.dom("[data-test-sign-in-to-load]").doesNotExist();
    assert.dom("[data-test-up-next]").hasText("Songs that play next show here.");
  });

  test("a list that the player reads shows Loading…, until it ends", async function (assert) {
    const radio = this.owner.lookup("service:radio") as RadioService;
    const reading = Promise.withResolvers<void>();

    radio.reading = reading.promise;

    const rendered = render(<template><UpNext /></template>);

    await waitFor("[data-test-up-next] p", { timeout: 2000 });
    assert.dom("[data-test-up-next]").hasText("Loading…");

    reading.resolve();
    await rendered;

    assert.dom("[data-test-up-next]").hasText("Songs that play next show here.");
  });
});
