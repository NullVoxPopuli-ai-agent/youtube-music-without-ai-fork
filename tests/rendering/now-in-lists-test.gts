import { click, render } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { PlayableSong } from "#components/playable-song.gts";
import { SongCard } from "#components/song-card.gts";

import type { TestContext } from "@ember/test-helpers";
import type RadioService from "#services/radio.ts";
import type { Song } from "#utils/youtube.ts";

const NOW: Song = {
  id: "aaaaaaaaaaa",
  title: "First",
  author: "Rick Astley - Topic",
  thumbnail: undefined,
};
const OTHER: Song = {
  id: "bbbbbbbbbbb",
  title: "Second",
  author: "Rick Astley - Topic",
  thumbnail: undefined,
};

/**
 * The states of the YouTube IFrame API, which the tests do not load.
 */
const STATES = { PLAYING: 1, PAUSED: 2, BUFFERING: 3 };

/**
 * Whether this test added the stand-in `YT`, so that other tests do not see it.
 */
let added = false;

/**
 * The radio has `NOW`, and it plays. Pause and play are steps, and change the state
 * as the player's events would.
 */
function playing(context: TestContext, assert: Assert) {
  const radio = context.owner.lookup("service:radio") as RadioService;
  const global = window as unknown as { YT?: { PlayerState: typeof STATES } };

  if (!global.YT) {
    global.YT = { PlayerState: STATES };
    added = true;
  }

  radio.songs.know([NOW, OTHER]);
  radio.queue = [NOW.id];
  radio.index = 0;
  radio.state = STATES.PLAYING;
  radio.player = {
    pauseVideo: () => {
      assert.step("pause");
      radio.state = STATES.PAUSED;
    },
    playVideo: () => {
      assert.step("play");
      radio.state = STATES.PLAYING;
    },
  } as unknown as YT.Player;

  return radio;
}

module("Rendering | the song that plays, in lists", function (hooks) {
  setupRenderingTest(hooks);

  hooks.afterEach(function () {
    if (added) delete (window as unknown as { YT?: unknown }).YT;
    added = false;
  });

  test("its row shows moving bars and Pause, and a click pauses and plays it", async function (assert) {
    playing(this, assert);

    const other = () => assert.step("play other");

    await render(
      <template>
        <PlayableSong @id={{NOW.id}} @song={{NOW}} />
        <PlayableSong @id={{OTHER.id}} @song={{OTHER}} @onPlay={{other}} />
      </template>,
    );

    assert.dom(`[data-test-play='${NOW.id}']`).hasAria("label", "Pause First");
    assert
      .dom(`[data-test-play='${NOW.id}'] [data-test-level-bars]`)
      .hasAttribute("data-test-level-bars", "playing");
    assert.dom(`[data-test-play='${OTHER.id}'] [data-test-level-bars]`).doesNotExist();

    await click(`[data-test-play='${NOW.id}']`);

    assert.dom(`[data-test-play='${NOW.id}']`).hasAria("label", "Play First");
    assert
      .dom(`[data-test-play='${NOW.id}'] [data-test-level-bars]`)
      .hasAttribute("data-test-level-bars", "paused");

    await click(`[data-test-song='${NOW.id}']`);
    await click(`[data-test-play='${OTHER.id}']`);

    assert.verifySteps(["pause", "play", "play other"]);
  });

  test("its card on Home shows the same, and a click pauses it", async function (assert) {
    playing(this, assert);

    const start = (id: string) => assert.step(`start ${id}`);

    await render(
      <template>
        <SongCard @song={{NOW}} @onPlay={{start}} />
        <SongCard @song={{OTHER}} @onPlay={{start}} />
      </template>,
    );

    assert.dom(`[data-test-song-card='${NOW.id}']`).hasAria("label", "Pause First");
    assert.dom(`[data-test-song-card='${OTHER.id}'] [data-test-level-bars]`).doesNotExist();

    await click(`[data-test-song-card='${NOW.id}']`);
    await click(`[data-test-song-card='${OTHER.id}']`);

    assert.verifySteps(["pause", `start ${OTHER.id}`]);
  });
});
