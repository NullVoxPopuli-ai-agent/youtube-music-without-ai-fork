import { module, test } from "qunit";

import { lineAt, linesOf, type Lyrics, pickLyrics } from "#utils/lrclib.ts";

function version(id: number, duration: number, synced?: string): Lyrics {
  return {
    id,
    title: "Get Lucky",
    artist: "Daft Punk",
    album: "Random Access Memories",
    duration,
    instrumental: false,
    plain: "Like the legend of the phoenix",
    synced,
  };
}

module("Unit | lyrics", function () {
  test("LRC text becomes timed lines in time order, with repeated lines at each time", function (assert) {
    const lines = linesOf(
      [
        "[ar: Daft Punk]",
        "[00:07.14] Like the legend of the phoenix, huh",
        "[00:19.52][01:02.00] All ends with beginnings",
        "[00:23.77] ",
      ].join("\n"),
    );

    assert.deepEqual(lines, [
      { time: 7.14, text: "Like the legend of the phoenix, huh" },
      { time: 19.52, text: "All ends with beginnings" },
      { time: 23.77, text: "" },
      { time: 62, text: "All ends with beginnings" },
    ]);
  });

  test("the line that is sung is the last line that started", function (assert) {
    const lines = linesOf("[00:07.00] One\n[00:19.00] Two\n[00:23.00] Three");

    assert.strictEqual(lineAt(lines, 0), -1);
    assert.strictEqual(lineAt(lines, 7), 0);
    assert.strictEqual(lineAt(lines, 22.9), 1);
    assert.strictEqual(lineAt(lines, 300), 2);
  });

  test("the version of the lyrics with the closest length wins", function (assert) {
    const radioEdit = version(1, 248, "[00:01.00] a");
    const album = version(2, 370, "[00:07.00] b");

    assert.strictEqual(pickLyrics([radioEdit, album], 369.5), album);
    assert.strictEqual(pickLyrics([radioEdit, album], 250), radioEdit);
  });

  test("without a length, the first version with synced lyrics wins", function (assert) {
    const plainOnly = version(1, 248);
    const synced = version(2, 370, "[00:07.00] b");

    assert.strictEqual(pickLyrics([plainOnly, synced]), synced);
    assert.strictEqual(pickLyrics([plainOnly]), plainOnly);
    assert.strictEqual(pickLyrics([]), undefined);
  });
});
