import { click, render, settled } from "@ember/test-helpers";
import { module, test } from "qunit";
import { setupRenderingTest } from "ember-qunit";

import { NowPlaying } from "#components/now-playing.gts";
import { SkipHistory } from "#components/skip-history.gts";

import type ApplicationInstance from "@ember/application/instance";
import type { TestContext } from "@ember/test-helpers";
import type RadioService from "#services/radio.ts";
import type { Song } from "#utils/youtube.ts";

/**
 * "Red Velvet Brass" is a confirmed artist on the Ammit list, without a channel id,
 * so the list finds it by name.
 */
const SONGS: Song[] = [
  { id: "aaaaaaaaaaa", title: "First", author: "Rick Astley - Topic", thumbnail: undefined },
  { id: "bbbbbbbbbbb", title: "Listed", author: "Red Velvet Brass - Topic", thumbnail: undefined },
  { id: "ccccccccccc", title: "Third", author: "Rick Astley - Topic", thumbnail: undefined },
  { id: "vvvvvvvvvvv", title: "A video", author: "RickAstleyVEVO", thumbnail: undefined },
  { id: "wwwwwwwwwww", title: "Another video", author: "RickAstleyVEVO", thumbnail: undefined },
];

/**
 * The YouTube IFrame player, which the tests cannot load. Each call that changes what
 * plays is a step.
 */
function playerFor(assert: Assert): YT.Player {
  return {
    loadVideoById: (id: string) => assert.step(`load ${id}`),
    cueVideoById: (id: string) => assert.step(`cue ${id}`),
    stopVideo: () => assert.step("stop"),
    getCurrentTime: () => 0,
    seekTo: (seconds: number) => assert.step(`seek ${seconds}`),
  } as unknown as YT.Player;
}

/**
 * A queue of known songs, so that no song needs a lookup, with the song at `index` playing.
 */
function queue(context: TestContext, assert: Assert, ids: string[], index: number) {
  const radio = context.owner.lookup("service:radio") as RadioService;

  radio.know(SONGS);
  radio.player = playerFor(assert);
  radio.queue = ids;
  radio.index = index;

  return radio;
}

module("Rendering | radio queue", function (hooks) {
  setupRenderingTest(hooks);

  /**
   * The radio saves skips and settings in localStorage, so each test puts it back.
   */
  let saved: [string, string][] = [];

  hooks.beforeEach(async function () {
    saved = Object.entries<string>(localStorage);

    /**
     * The radio writes the song that plays to the URL, so the router needs a first route.
     */
    (this.owner as ApplicationInstance).setupRouter();
    await this.owner.lookup("service:router").transitionTo("/");
  });

  hooks.afterEach(function () {
    localStorage.clear();

    for (const [key, value] of saved) localStorage.setItem(key, value);
  });

  test("Skip passes over a song by a listed artist, and logs it", async function (assert) {
    const radio = queue(this, assert, ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"], 0);

    await radio.blocklist.list;
    await render(
      <template>
        <NowPlaying />
        <SkipHistory />
      </template>,
    );
    await click("[aria-label='Skip']");

    assert.verifySteps(["load ccccccccccc"]);
    assert.dom("[data-test-now-title]").hasText("Third");
    assert.dom("[data-test-skip='bbbbbbbbbbb']").exists();
  });

  test("Skip passes over a song with a thumbs down", async function (assert) {
    localStorage.setItem("radio-filter/ratings", JSON.stringify([["bbbbbbbbbbb", "dislike"]]));

    const radio = queue(this, assert, ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"], 0);

    /**
     * Not by a listed artist, so only the thumbs down skips it.
     */
    radio.songs.set("bbbbbbbbbbb", {
      id: "bbbbbbbbbbb",
      title: "Disliked",
      author: "Rick Astley - Topic",
      thumbnail: undefined,
    });

    await render(<template><NowPlaying /></template>);
    await click("[aria-label='Skip']");

    assert.verifySteps(["load ccccccccccc"]);
  });

  test("Previous passes over skipped songs", async function (assert) {
    const radio = queue(this, assert, ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"], 2);

    await radio.blocklist.list;
    await render(<template><NowPlaying /></template>);
    await click("[aria-label='Previous']");

    assert.verifySteps(["load aaaaaaaaaaa"]);
  });

  test("with Songs only, Skip passes over music videos while songs are left", async function (assert) {
    const radio = queue(this, assert, ["aaaaaaaaaaa", "vvvvvvvvvvv", "ccccccccccc"], 0);

    radio.songsOnly = true;

    await render(<template><NowPlaying /></template>);
    await click("[aria-label='Skip']");

    assert.verifySteps(["load ccccccccccc"]);
  });

  test("with Songs only, the first music video plays when only videos are left", async function (assert) {
    const radio = queue(this, assert, ["aaaaaaaaaaa", "vvvvvvvvvvv", "wwwwwwwwwww"], 0);

    radio.songsOnly = true;

    await render(<template><NowPlaying /></template>);
    await click("[aria-label='Skip']");

    assert.verifySteps(["load vvvvvvvvvvv"]);
  });

  test("without Songs only, Skip plays the next music video", async function (assert) {
    const radio = queue(this, assert, ["aaaaaaaaaaa", "vvvvvvvvvvv", "ccccccccccc"], 0);

    radio.songsOnly = false;

    await render(<template><NowPlaying /></template>);
    await click("[aria-label='Skip']");

    assert.verifySteps(["load vvvvvvvvvvv"]);
  });

  test("after a page load, the song in the URL waits for Play", async function (assert) {
    const radio = this.owner.lookup("service:radio") as RadioService;

    radio.know(SONGS);
    radio.songsOnly = false;
    radio.mixReader = {
      read: () => Promise.resolve(["ccccccccccc"]),
    } as unknown as RadioService["mixReader"];
    radio.urlState.replace({ v: "aaaaaaaaaaa" });

    await render(<template><NowPlaying /></template>);
    radio.attach(playerFor(assert));
    await settled();

    assert.verifySteps(["cue aaaaaaaaaaa"]);

    await click("[aria-label='Skip']");

    assert.verifySteps(["load ccccccccccc"]);
  });

  test("with autoplay off, the music stops at the end of the queue", async function (assert) {
    const radio = queue(this, assert, ["aaaaaaaaaaa"], 0);

    /**
     * With autoplay on, a new mix would start from the song that the URL names.
     */
    radio.urlState.replace({ v: "aaaaaaaaaaa" });
    radio.autoplay = false;

    await render(<template><NowPlaying /></template>);
    await click("[aria-label='Skip']");

    assert.verifySteps(["stop"]);
  });
});
