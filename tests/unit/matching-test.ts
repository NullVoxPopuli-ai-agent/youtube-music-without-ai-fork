import { module, test } from "qunit";

import { ArtistIndex } from "#utils/ammit.ts";
import { isNightcore, youTubeIdOf } from "#utils/youtube.ts";

const index = new ArtistIndex([
  ["UCvelvetsundown0000000000", "The Velvet Sundown", 0],
  ["", "Modern Talking", 0],
  ["UCnoname000000000000000000", "", 0],
  ["UCjuliadem0000000000000000", "@JuliaDem", 1],
]);

module("Unit | matching a video to the Ammit list", function () {
  test("a video from a listed channel matches, by channel id", function (assert) {
    const artist = index.find({
      author: "Someone Else - Topic",
      title: "Dust on the Wind",
      channelId: "UCvelvetsundown0000000000",
    });

    assert.deepEqual(artist, {
      id: "UCvelvetsundown0000000000",
      name: "The Velvet Sundown",
      confidence: "confirmed",
    });
  });

  test("an artist with no name on the list shows the name of the channel", function (assert) {
    const artist = index.find({
      author: "Nameless Beats - Topic",
      title: "Lo-fi",
      channelId: "UCnoname000000000000000000",
    });

    assert.strictEqual(artist?.name, "Nameless Beats");
  });

  test("an automatic Topic channel matches its artist by name", function (assert) {
    assert.strictEqual(
      index.find({ author: "The Velvet Sundown - Topic", title: "Dust on the Wind" })?.name,
      "The Velvet Sundown",
    );
  });

  test("a VEVO channel matches, with no spaces in its name", function (assert) {
    assert.deepEqual(index.find({ author: "ModernTalkingVEVO", title: "Cheri Cheri Lady" }), {
      id: "name:moderntalking",
      name: "Modern Talking",
      confidence: "confirmed",
    });
  });

  test("an upload titled 'Artist - Song' on another channel matches", function (assert) {
    assert.strictEqual(
      index.find({ author: "BangersOnly", title: "The Velvet Sundown - Dust on the Wind (Lyrics)" })
        ?.name,
      "The Velvet Sundown",
    );
  });

  test("an artist that a program picked matches by channel id only", function (assert) {
    assert.strictEqual(
      index.find({
        author: "@JuliaDem",
        title: "Song",
        channelId: "UCjuliadem0000000000000000",
      })?.confidence,
      "heuristic",
    );
    assert.strictEqual(index.find({ author: "@JuliaDem", title: "Song" }), undefined);
  });

  test("other artists do not match", function (assert) {
    assert.strictEqual(
      index.find({ author: "Rick Astley", title: "Rick Astley - Never Gonna Give You Up" }),
      undefined,
    );
  });
});

module("Unit | video ids from pasted links", function () {
  test("YouTube Music, YouTube and short links", function (assert) {
    assert.strictEqual(
      youTubeIdOf("https://music.youtube.com/watch?v=eQJ9IWoclhk&si=abc"),
      "eQJ9IWoclhk",
    );
    assert.strictEqual(
      youTubeIdOf("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ"),
      "dQw4w9WgXcQ",
    );
    assert.strictEqual(youTubeIdOf("youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.strictEqual(youTubeIdOf("dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.strictEqual(youTubeIdOf("not a link"), undefined);
  });
});

module("Unit | nightcore titles", function () {
  test("the word counts anywhere in the title, in any case", function (assert) {
    assert.true(isNightcore("Nightcore - Angel With A Shotgun"));
    assert.true(isNightcore("Rockefeller Street [NIGHTCORE]"));
    assert.true(isNightcore("Bad Boy #nightcore"));
  });

  test("other titles do not match", function (assert) {
    assert.false(isNightcore("Midnight Core"));
    assert.false(isNightcore("Nightcall"));
  });
});
