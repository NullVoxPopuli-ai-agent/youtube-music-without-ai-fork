import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import { type Found, songFromFound } from "#utils/google.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type RadioService from "#services/radio.ts";
import type { Song } from "#utils/youtube.ts";

const STORAGE_KEY = "radio-filter/versions";

export type Version = "song" | "video";

/**
 * "Name - Topic" channels are YouTube's own audio-only uploads of songs.
 */
function isSong(song: Song): boolean {
  return /\s-\sTopic$/i.test(song.author);
}

/**
 * A title without "(Official Video)", "[4K]", "ft. …" and the like.
 */
function cleanTitle(title: string): string {
  return title
    .replace(/\s*[([][^)\]]*[)\]]/g, "")
    .replace(/\s+(ft|feat)\.?\s.*$/i, "")
    .trim();
}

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
 * The artist of a song: the channel without " - Topic" or "VEVO".
 */
function artistOf(song: Song): string {
  return song.author.replace(/\s+-\s+Topic$/i, "").replace(/VEVO$/i, "");
}

/**
 * The title without "Artist - " in front, as music videos often have it.
 */
function titleOf(song: Song): string {
  const parts = song.title.split(" - ");

  return parts.length > 1 ? parts.slice(1).join(" - ") : song.title;
}

/**
 * Song and Video, as in YouTube Music: the audio-only upload of a song, or its music video.
 * The Data API does not link the two, so a search finds the other one, once for each pair.
 */
export default class VersionsService extends Service {
  @service declare account: AccountService;
  @service declare radio: RadioService;

  @tracked switching: Promise<void> | undefined;

  #pairs = new Map<string, string>(readStored<[string, string][]>(STORAGE_KEY) ?? []);

  versionOf(song: Song): Version {
    return isSong(song) ? "song" : "video";
  }

  /**
   * Call it from a click: it can open Google's sign-in window, for the search.
   */
  switchTo = (version: Version) => {
    this.switching = this.#switchTo(version);
  };

  async #switchTo(version: Version) {
    const id = this.radio.current;
    const song = id ? this.radio.songs.get(id) : undefined;

    if (!id || !song || this.versionOf(song) === version) return;

    await this.account.ensureSignedIn();

    const other = await this.#other(song, version);

    if (!other) {
      throw new Error(
        version === "song"
          ? "YouTube has no song version of this video."
          : "YouTube has no music video of this song.",
      );
    }

    /**
     * The player may have moved on during the search.
     */
    if (this.radio.current === id) this.radio.replaceCurrent(other);
  }

  /**
   * The song version of a video, for "Songs only": from an earlier pair, or from one search
   * when the account is signed in. Without either, there is none.
   */
  async songVersionOf(song: Song): Promise<string | undefined> {
    if (this.versionOf(song) === "song") return song.id;

    const known = this.#pairs.get(song.id);

    if (known) return known;
    if (!this.account.signedIn) return undefined;

    return this.#other(song, "song");
  }

  /**
   * The id of the other version, from an earlier pair or from a search (100 quota units).
   */
  async #other(song: Song, version: Version): Promise<string | undefined> {
    const known = this.#pairs.get(song.id);

    if (known) return known;

    const found = await this.account.searchMusic(`${artistOf(song)} ${cleanTitle(titleOf(song))}`);
    const match = this.#pick(found, song, version);

    if (!match) return undefined;

    this.radio.know([songFromFound(match)]);
    this.#pairs.set(song.id, match.id);
    this.#pairs.set(match.id, song.id);
    writeStored(STORAGE_KEY, Array.from(this.#pairs));

    return match.id;
  }

  #pick(found: Found[], song: Song, version: Version): Found | undefined {
    const core = coreOf(titleOf(song));

    return found.find((item) => {
      if (item.id === song.id) return false;

      const itemSong = songFromFound(item);

      if (this.versionOf(itemSong) !== version) return false;

      const itemCore = coreOf(titleOf(itemSong));

      return itemCore.includes(core) || core.includes(itemCore);
    });
  }
}
