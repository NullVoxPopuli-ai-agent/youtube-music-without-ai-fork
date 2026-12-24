import { click, render, waitFor } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { PlayableSong } from "#components/playable-song.gts";

import type SongsService from "#services/songs.ts";
import type { Song } from "#utils/youtube.ts";

const SONG: Song = {
  id: "aaaaaaaaaaa",
  title: "First",
  author: "Rick Astley - Topic",
  thumbnail: undefined,
};

const NIGHTCORE: Song = {
  id: "nnnnnnnnnnn",
  title: "Nightcore - Third",
  author: "Rick Astley - Topic",
  thumbnail: undefined,
};

module("Rendering | playable song", function (hooks) {
  setupRenderingTest(hooks);

  test("a click on the row plays the song, and a click on a control in the row does not", async function (assert) {
    const play = (id: string) => () => assert.step(`play ${id}`);

    await render(
      <template>
        <PlayableSong @id={{SONG.id}} @song={{SONG}} @onPlay={{play SONG.id}} />
        <PlayableSong @id={{NIGHTCORE.id}} @song={{NIGHTCORE}} @onPlay={{play NIGHTCORE.id}} />
      </template>,
    );

    await click(`[data-test-song='${SONG.id}']`);
    await click(`[data-test-play='${SONG.id}']`);
    await click(`[data-test-song-menu='${SONG.id}']`);
    await click(`[data-test-song='${NIGHTCORE.id}']`);

    assert.dom(`[data-test-play='${SONG.id}']`).hasAria("label", "Play First");
    assert.dom(`[data-test-play='${NIGHTCORE.id}']`).doesNotExist("a skipped song has no play");
    assert.verifySteps(["play aaaaaaaaaaa", "play aaaaaaaaaaa"]);
  });

  test("with a sign-in, the row shows the length of the song", async function (assert) {
    const songs = this.owner.lookup("service:songs") as SongsService;
    const { account } = songs;

    Object.defineProperty(account, "liveToken", { value: "token" });

    account.videos = (ids) => {
      assert.step(`ask ${ids.join(" ")}`);

      return Promise.resolve([{ song: SONG, aspect: 1, madeForKids: false, duration: 3 * 60 + 5 }]);
    };

    await render(<template><PlayableSong @id={{SONG.id}} @song={{SONG}} /></template>);

    songs.describeFirst([SONG.id]);
    await waitFor("[data-test-duration]:not(:empty)");

    assert.dom("[data-test-duration]").hasText("3:05");
    assert.verifySteps(["ask aaaaaaaaaaa"]);
  });
});
