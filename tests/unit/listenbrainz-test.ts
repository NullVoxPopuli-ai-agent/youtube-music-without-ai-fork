import { module, test } from "qunit";

import { type ApiSimilar, discoverIn, popularIn, similarIn } from "#utils/listenbrainz.ts";

function row(id: string, title: string, artist: string, score: number): ApiSimilar {
  return { recording_mbid: id, recording_name: title, artist_credit_name: artist, score };
}

module("Unit | listenbrainz", function () {
  test("each song shows once, best first, without the seed song", function (assert) {
    const songs = similarIn(
      [
        row("a", "Africa", "Toto", 700),
        row("seed-2", "Take On Me", "a-ha", 2000),
        row("b", "Tainted Love", "Soft Cell", 900),
        row("seed", "Take On Me", "a-ha", 1500),
        row("c", "africa", "TOTO", 800),
      ],
      { id: "seed", title: "Take On Me", artist: "a-ha" },
    );

    assert.deepEqual(
      songs.map((song) => `${song.artist} - ${song.title}`),
      ["Soft Cell - Tainted Love", "TOTO - africa"],
    );
  });

  test("a popular song shows once, with the cover of its first release", function (assert) {
    const songs = popularIn([
      {
        track_name: "SWIM",
        artist_name: "BTS",
        caa_id: 1,
        caa_release_mbid: "r1",
        listen_count: 9,
      },
      {
        track_name: "Swim",
        artist_name: "BTS",
        caa_id: 2,
        caa_release_mbid: "r2",
        listen_count: 7,
      },
      { track_name: "Golden", artist_name: "HUNTR/X", caa_id: null, listen_count: 5 },
    ]);

    assert.deepEqual(songs, [
      { title: "SWIM", artist: "BTS", cover: "https://coverartarchive.org/release/r1/1-250.jpg" },
      { title: "Golden", artist: "HUNTR/X", cover: undefined },
    ]);
  });

  test("Discover ranks songs that many seeds share first, without played or skipped songs", function (assert) {
    const songs = discoverIn(
      [
        [
          row("a", "Africa", "Toto", 1000),
          row("b", "Tainted Love", "Soft Cell", 900),
          row("c", "Take On Me", "a-ha", 800),
        ],
        [row("d", "Down Under", "Men at Work", 50), row("b", "Tainted Love", "Soft Cell", 40)],
        [row("e", "Golden", "AI Band", 10)],
      ],
      [{ title: "Take On Me", artist: "a-ha" }],
      (song) => song.artist === "AI Band",
    );

    assert.deepEqual(
      songs.map((song) => song.title),
      ["Tainted Love", "Africa", "Down Under"],
    );
  });
});
