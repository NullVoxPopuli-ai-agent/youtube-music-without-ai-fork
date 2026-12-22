import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { ArtistLink } from "#components/artist-link.gts";
import { SongMenu } from "#components/song-menu.gts";

import type SongsService from "#services/songs.ts";
import type { Song } from "#utils/youtube.ts";

module("Rendering | song menu", function (hooks) {
  setupRenderingTest(hooks);

  test("the error of one artist link does not show on the menu of each song", async function (assert) {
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
        <ArtistLink @song={{song}} />
        <SongMenu @id="aaaaaaaaaaa" />
        <SongMenu @id="bbbbbbbbbbb" />
      </template>,
    );
    await click("[data-test-artist-link]");

    assert.dom("[role='alert']").exists({ count: 1 });
  });
});
