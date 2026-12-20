import { module, test } from "qunit";

import { youTubeIdOf } from "#utils/youtube.ts";
import { ArtistIndex, type ZoundhubArtist } from "#utils/zoundhub.ts";

function artist(name: string, rating: number): ZoundhubArtist {
  return { id: name, slug: name.toLowerCase(), name, rating };
}

const index = new ArtistIndex([
  artist("The Velvet Sundown", 5),
  artist("Modern Talking", 2),
  artist("Breaking Rust", 3),
  artist("Breaking Rust", 5),
]);

module("Unit | matching a video to the Zoundhub list", function () {
  test("an automatic Topic channel matches its artist", function (assert) {
    assert.strictEqual(
      index.find({ author: "The Velvet Sundown - Topic", title: "Dust on the Wind" })?.name,
      "The Velvet Sundown",
    );
  });

  test("a VEVO channel matches, with no spaces in its name", function (assert) {
    assert.strictEqual(
      index.find({ author: "ModernTalkingVEVO", title: "Cheri Cheri Lady" })?.name,
      "Modern Talking",
    );
  });

  test("an upload titled 'Artist - Song' on another channel matches", function (assert) {
    assert.strictEqual(
      index.find({ author: "BangersOnly", title: "The Velvet Sundown - Dust on the Wind (Lyrics)" })
        ?.name,
      "The Velvet Sundown",
    );
  });

  test("of two artists with one name, the higher rating counts", function (assert) {
    assert.strictEqual(index.find({ author: "Breaking Rust", title: "Walk My Walk" })?.rating, 5);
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
