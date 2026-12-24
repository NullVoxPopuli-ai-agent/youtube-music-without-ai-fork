import { module, test } from "qunit";

import { type ApiSimilar, similarIn } from "#utils/listenbrainz.ts";

function row(id: string, title: string, artist: string, score: number): ApiSimilar {
  return { recording_mbid: id, recording_name: title, artist_credit_name: artist, score };
}

module("Unit | similar songs", function () {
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
});
