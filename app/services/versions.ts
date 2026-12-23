import Service, { service } from "@ember/service";

import { FreshMap } from "#utils/fresh-storage.ts";
import { type Found, songFromFound } from "#utils/google.ts";
import { artistOf, cleanTitle, isSongVersion, type Song, songTitleOf } from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";
import type SongsService from "#services/songs.ts";

const STORAGE_KEY = "radio-filter/versions";

export type Version = "song" | "video";

/**
 * The words of a title that both versions share, for comparing them.
 */
function coreOf(title: string): string {
  return cleanTitle(title)
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Song and Video, as in YouTube Music: the audio-only upload of a song, or its music video.
 * The Data API does not link the two, so a search finds the other one, once for each pair.
 */
export default class VersionsService extends Service {
  @service declare account: AccountService;
  @service declare songs: SongsService;

  #pairs = new FreshMap<string>(STORAGE_KEY);

  clear() {
    this.#pairs.clear();
  }

  versionOf(song: Song): Version {
    return isSongVersion(song) ? "song" : "video";
  }

  /**
   * The id of the other version. It throws when YouTube has none.
   * Call it from a click: it can open Google's sign-in window, for the search.
   */
  async findOther(song: Song, version: Version): Promise<string> {
    await this.account.ensureSignedIn();

    const other = await this.#other(song, version);

    if (!other) {
      throw new Error(
        version === "song"
          ? "The app did not find a song version of this video on YouTube."
          : "The app did not find a music video of this song on YouTube.",
      );
    }

    return other;
  }

  /**
   * The song version that the app knows already. It never searches, so it is for work
   * that the user did not ask for, such as the start of a radio.
   */
  knownSongVersionOf(song: Song): string | undefined {
    return this.versionOf(song) === "song" ? song.id : this.#pairs.get(song.id);
  }

  /**
   * The song version of a video, from an earlier pair or from a search.
   * Call it from a click that needs the song version, such as "Go to album".
   */
  async songVersionOf(song: Song): Promise<string | undefined> {
    const known = this.knownSongVersionOf(song);

    if (known || !this.account.signedIn) return known;

    return this.#other(song, "song");
  }

  /**
   * The id of the other version, from an earlier pair or from a search.
   */
  async #other(song: Song, version: Version): Promise<string | undefined> {
    const known = this.#pairs.get(song.id);

    if (known) return known;

    const found = await this.account.searchMusic(
      `${artistOf(song)} ${cleanTitle(songTitleOf(song))}`,
    );

    return this.#keep(song, this.#pick(found, song, version));
  }

  /**
   * The song version of a video among the songs of its artist's " - Topic" channel.
   */
  songVersionIn(found: Found[], song: Song): string | undefined {
    return this.#keep(song, this.#pick(found, song, "song"));
  }

  #keep(song: Song, match: Found | undefined): string | undefined {
    if (!match) return undefined;

    this.songs.know([songFromFound(match)]);
    this.#pairs.update([
      [song.id, match.id],
      [match.id, song.id],
    ]);

    return match.id;
  }

  #pick(found: Found[], song: Song, version: Version): Found | undefined {
    const core = coreOf(songTitleOf(song));

    return found.find((item) => {
      if (item.id === song.id) return false;

      const itemSong = songFromFound(item);

      if (this.versionOf(itemSong) !== version) return false;

      const itemCore = coreOf(songTitleOf(itemSong));

      /**
       * A title with only text in brackets has no words left, and each title includes that.
       */
      if (!core || !itemCore) return false;

      return itemCore.includes(core) || core.includes(itemCore);
    });
  }
}
