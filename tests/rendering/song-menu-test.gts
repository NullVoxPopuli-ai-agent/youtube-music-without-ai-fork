import { click, render, waitFor } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { ArtistLink } from "#components/artist-link.gts";
import { ErrorBar } from "#components/error-bar.gts";
import { SongMenu } from "#components/song-menu.gts";

import type SongsService from "#services/songs.ts";
import type { Song } from "#utils/youtube.ts";

module("Rendering | song menu", function (hooks) {
  setupRenderingTest(hooks);

  test("an error shows in the error bar, not in the rows of the songs", async function (assert) {
    /**
     * Without a channel id, the link needs Google sign-in, which the tests do not have.
     */
    const song: Song = {
      id: "aaaaaaaaaaa",
      title: "First",
      author: "RickAstleyVEVO",
      thumbnail: undefined,
    };

    (this.owner.lookup("service:songs") as SongsService).know([song]);

    await render(
      <template>
        <div data-test-rows>
          <ArtistLink @song={{song}} />
          <SongMenu @id="aaaaaaaaaaa" />
          <SongMenu @id="bbbbbbbbbbb" />
        </div>
        <ErrorBar />
      </template>,
    );

    const rows = document.querySelector<HTMLElement>("[data-test-rows]");
    const height = rows?.offsetHeight;

    await click("[data-test-artist-link]");
    await waitFor("[data-test-error-bar]");

    assert.dom("[data-test-error-bar] [role='alert']").includesText("to sign in.");
    assert.dom("[data-test-rows] [role='alert']").doesNotExist();
    assert.strictEqual(rows?.offsetHeight, height, "the rows keep their height");

    await click("[data-test-error-bar] button");

    assert.dom("[data-test-error-bar]").doesNotExist();
  });
});
