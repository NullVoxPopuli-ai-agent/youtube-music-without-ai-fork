import { module, test } from "qunit";
import { setupTest } from "ember-qunit";

import type AccountService from "#services/account.ts";
import type BrowseService from "#services/browse.ts";
import type { Found } from "#utils/google.ts";
import type { Song } from "#utils/youtube.ts";

const VIDEO = "vvvvvvvvvvv";
const SONG = "sssssssssss";
const TOPIC = "UCdaftpunktopic000000000";

const DESCRIPTION = `Provided to YouTube by Columbia

Get Lucky · Daft Punk

Random Access Memories

℗ 2013 Daft Life Limited`;

function found(item: Partial<Found>): Found {
  return {
    kind: "track",
    id: SONG,
    title: "Get Lucky",
    channel: "Daft Punk - Topic",
    channelId: TOPIC,
    thumbnail: undefined,
    ...item,
  };
}

module("Unit | the album of a song", function (hooks) {
  setupTest(hooks);

  let account: AccountService;
  let browse: BrowseService;
  let descriptions: Record<string, string>;

  /**
   * An account that is signed in, where the search of all music finds only a music video.
   */
  hooks.beforeEach(function (assert) {
    localStorage.removeItem("radio-filter/versions");
    localStorage.removeItem("radio-filter/topic-channels");

    account = this.owner.lookup("service:account") as AccountService;
    browse = this.owner.lookup("service:browse") as BrowseService;
    descriptions = { [VIDEO]: "Official video.", [SONG]: DESCRIPTION };

    account.token = "token";
    account.ensureSignedIn = () => Promise.resolve();

    account.videoDetails = (id) => {
      assert.step(`details ${id}`);

      return Promise.resolve({
        channelId: TOPIC,
        channelTitle: "Daft Punk - Topic",
        description: descriptions[id] ?? "",
      });
    };

    account.searchMusic = () => {
      assert.step("search all music");

      return Promise.resolve([found({ id: "ooooooooooo", channel: "DaftPunkVEVO" })]);
    };

    account.findTopicChannel = (name) => {
      assert.step(`find the channel of ${name}`);

      return Promise.resolve(TOPIC);
    };

    account.channelSongs = (_, title) => {
      assert.step(`search the channel for ${title}`);

      return Promise.resolve([found({})]);
    };

    account.channelPlaylists = () =>
      Promise.resolve([
        found({ kind: "album", id: "OLAK5uy_ram", title: "Random Access Memories" }),
      ]);
  });

  hooks.afterEach(function () {
    localStorage.removeItem("radio-filter/versions");
    localStorage.removeItem("radio-filter/topic-channels");
  });

  function know(song: Partial<Song>) {
    browse.songs.know([
      {
        id: VIDEO,
        title: "Daft Punk - Get Lucky (Official Video)",
        author: "Columbia Records",
        thumbnail: undefined,
        ...song,
      },
    ]);
  }

  test("when the search finds only videos, the artist's channel has the song version", async function (assert) {
    know({});

    const album = await browse.albumOfSong(VIDEO);

    assert.strictEqual(album.list, "OLAK5uy_ram");
    assert.verifySteps([
      `details ${VIDEO}`,
      "search all music",
      "find the channel of Daft Punk",
      "search the channel for Get Lucky",
      `details ${SONG}`,
    ]);
  });

  test("a song version on a channel without Topic in its name needs no search", async function (assert) {
    know({ id: SONG, title: "Get Lucky", author: "Daft Punk" });

    const album = await browse.albumOfSong(SONG);

    assert.strictEqual(album.title, "Random Access Memories");
    assert.verifySteps([`details ${SONG}`]);
  });

  test("a miss says that the app did not find the album, not that there is none", async function (assert) {
    know({});
    account.channelSongs = () => Promise.resolve([]);

    await assert.rejects(
      browse.albumOfSong(VIDEO),
      /The app did not find the album of this song on YouTube\./,
    );
    assert.verifySteps([`details ${VIDEO}`, "search all music", "find the channel of Daft Punk"]);
  });
});
