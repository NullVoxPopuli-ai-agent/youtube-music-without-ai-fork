import { visit } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupApplicationTest } from "ember-qunit";

module("Application | privacy", function (hooks) {
  setupApplicationTest(hooks);

  hooks.beforeEach(function () {
    localStorage.removeItem("radio-filter/accepted-policy");
  });

  test("the app asks to accept the privacy policy and the YouTube terms first", async function (assert) {
    await visit("/");

    assert.dom("[data-test-policy-gate]").exists();
    assert.dom("[data-test-policy-gate] a[href='/privacy']").hasText("privacy policy");
    assert
      .dom("[data-test-policy-gate] a[href='https://www.youtube.com/t/terms']")
      .hasText("YouTube Terms of Service");
    assert.dom("[data-test-header-menu]").doesNotExist();
  });

  test("the privacy policy opens without the accept screen, with the Google links", async function (assert) {
    await visit("/privacy");

    assert.dom("[data-test-policy-gate]").doesNotExist();
    assert.dom("[data-test-privacy-policy] h1").hasText("Privacy policy");
    assert
      .dom("[data-test-privacy-policy] a[href='https://policies.google.com/privacy']")
      .hasText("Google Privacy Policy");
    assert
      .dom("[data-test-privacy-policy] a[href='https://myaccount.google.com/permissions']")
      .hasText("Google permissions page");
    assert
      .dom("[data-test-privacy-policy] a[href='https://www.youtube.com/t/terms']")
      .hasText("YouTube Terms of Service");
  });
});
