import { module, test } from "qunit";
import { setupTest } from "ember-qunit";

import { albumWith } from "#utils/albums.ts";
import { releasesIn } from "#utils/musicbrainz.ts";

import type AccountService from "#services/account.ts";
import type BrowseService from "#services/browse.ts";
import type { Found } from "#utils/google.ts";
import type { ApiReleased } from "#utils/musicbrainz.ts";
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
  let musicBrainz: (path: string) => Response;

  const realFetch = window.fetch.bind(window);
  const STORED = ["versions", "topic-channels", "albums"].map((key) => `radio-filter/${key}`);

  /**
   * An account that is signed in, where the search of all music finds only a music video.
   */
  hooks.beforeEach(function (assert) {
    for (const key of STORED) localStorage.removeItem(key);

    musicBrainz = () => new Response("", { status: 500 });

    window.fetch = (input) => {
      const url = new URL(input as string);

      if (url.hostname !== "musicbrainz.org") throw new Error(`An unexpected call to ${url.href}`);

      return Promise.resolve(musicBrainz(url.pathname));
    };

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
    window.fetch = realFetch;
    for (const key of STORED) localStorage.removeItem(key);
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

  test("MusicBrainz names the album and the channel, so YouTube is not searched", async function (assert) {
    know({});
    musicBrainz = (path) =>
      Response.json(
        path.includes("/recording")
          ? { recordings: [recording([{ title: "Random Access Memories", type: "Album" }])] }
          : {
              relations: [
                {
                  type: "youtube music",
                  url: { resource: `https://music.youtube.com/channel/${TOPIC}` },
                },
              ],
            },
      );

    const album = await browse.albumOfSong(VIDEO);

    assert.deepEqual(album, {
      list: "OLAK5uy_ram",
      title: "Random Access Memories",
      artist: { name: "Daft Punk", topicId: TOPIC },
    });
    assert.verifySteps([`details ${VIDEO}`]);

    await browse.albumOfSong(VIDEO);
    assert.verifySteps([], "the browser remembers the album");
  });

  test("a miss says that the app did not find the album, and another click does not search again", async function (assert) {
    know({});
    account.channelSongs = () => Promise.resolve([]);

    const message = /The app did not find the album of this song on YouTube\./;

    await assert.rejects(browse.albumOfSong(VIDEO), message);
    assert.verifySteps([`details ${VIDEO}`, "search all music", "find the channel of Daft Punk"]);

    await assert.rejects(browse.albumOfSong(VIDEO), message);
    assert.verifySteps([`details ${VIDEO}`]);
  });
});

const DAFT_PUNK = [{ name: "Daft Punk", artist: { id: "daft-punk", name: "Daft Punk" } }];
const VARIOUS = [{ name: "Various Artists", artist: { id: "various", name: "Various Artists" } }];

function recording(
  releases: { title: string; type: string; secondary?: string[]; by?: typeof VARIOUS }[],
): ApiReleased {
  return {
    title: "Get Lucky",
    "artist-credit": DAFT_PUNK,
    releases: releases.map(({ title, type, secondary, by }) => ({
      title,
      status: "Official",
      date: "2013-05-17",
      "artist-credit": by,
      "release-group": { "primary-type": type, "secondary-types": secondary },
    })),
  };
}

module("Unit | the releases of a song on MusicBrainz", function () {
  test("albums of the artist go first, and releases of various artists are left out", function (assert) {
    const releases = releasesIn(
      [
        recording([
          { title: "Now 28", type: "Album", secondary: ["Compilation"], by: VARIOUS },
          { title: "Get Lucky", type: "Single" },
          { title: "The Hits", type: "Album", secondary: ["Compilation"] },
          { title: "Random Access Memories", type: "Album" },
        ]),
      ],
      "Get, Lucky (Official Video)",
    );

    assert.deepEqual(releases, {
      artistId: "daft-punk",
      titles: ["Random Access Memories", "Get Lucky", "The Hits"],
    });
  });

  test("album titles match without punctuation, and without the name of the edition", function (assert) {
    const albums = ["Let's Talk", "Bones (Deluxe Edition)", "愛"].map((title) =>
      found({ kind: "album", id: `OLAK5uy_${title}`, title }),
    );

    assert.strictEqual(albumWith(["Let’s Talk"], albums), albums[0]);
    assert.strictEqual(albumWith(["Let’s Talk: The 2nd Album"], albums), albums[0]);
    assert.strictEqual(albumWith(["Unknown", "Bones"], albums), albums[1]);
    assert.strictEqual(albumWith(["愛"], albums), albums[2]);
    assert.strictEqual(albumWith(["<>"], albums), undefined);
  });
});
