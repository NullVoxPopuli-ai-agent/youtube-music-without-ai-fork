import Service, { service } from "@ember/service";

import { FreshMap } from "#utils/fresh-storage.ts";
import {
  discoverIn,
  type PopularSong,
  similarRecordings,
  similarRows,
  type SimilarSong,
} from "#utils/listenbrainz.ts";
import { findRecording } from "#utils/musicbrainz.ts";
import { artistOf, cleanTitle, type Song, songTitleOf } from "#utils/youtube.ts";

import type BlocklistService from "#services/blocklist.ts";
import type CreditsService from "#services/credits.ts";
import type HistoryService from "#services/history.ts";
import type RatingsService from "#services/ratings.ts";
import type SongsService from "#services/songs.ts";

const RECORDINGS_KEY = "radio-filter/recordings";

/**
 * How many songs of the history Discover starts from. Each new one costs a MusicBrainz call,
 * and MusicBrainz allows one a second.
 */
const SEEDS = 10;

/**
 * The title and the artist that MusicBrainz and ListenBrainz know a song by.
 */
function namesOf(song: Song) {
  return { title: cleanTitle(songTitleOf(song)), artist: artistOf(song) };
}

/**
 * Songs that people listen to together with a song, from ListenBrainz.
 */
export default class SimilarService extends Service {
  @service declare blocklist: BlocklistService;
  @service declare credits: CreditsService;
  @service declare history: HistoryService;
  @service declare ratings: RatingsService;
  @service declare songs: SongsService;

  /**
   * The MusicBrainz recording of each song, so a song costs the MusicBrainz search once.
   * `null`: MusicBrainz has no match.
   */
  #recordings = new FreshMap<string | null>(RECORDINGS_KEY, 500);

  /**
   * ListenBrainz knows songs by their MusicBrainz recording. The Song credits tile may have
   * found it already, and else MusicBrainz finds it by the title and the artist.
   */
  async recordingOf(song: Song): Promise<string | undefined> {
    const known = this.credits.knownFromMusicBrainz(song.id)?.id ?? this.#recordings.get(song.id);

    if (known !== undefined) return known ?? undefined;

    const { title, artist } = namesOf(song);
    const recording = await findRecording(title, artist);

    this.#recordings.set(song.id, recording ?? null);

    return recording;
  }

  clear() {
    this.#recordings.clear();
  }

  async of(id: string): Promise<SimilarSong[]> {
    const song = await this.songs.lookup(id);

    if (!song)
      throw new Error("YouTube does not describe this song, so the app cannot look it up.");

    const recording = await this.recordingOf(song);

    if (!recording)
      throw new Error("MusicBrainz does not know this song, so ListenBrainz cannot look it up.");

    return similarRecordings({ id: recording, ...namesOf(song) });
  }

  /**
   * The songs played most often in this browser, most played first, without disliked songs.
   */
  get seeds(): Song[] {
    const counts = new Map<string, { song: Song; count: number }>();

    for (const { song } of this.history.entries) {
      if (this.ratings.known(song.id) === "dislike") continue;

      const entry = counts.get(song.id) ?? { song, count: 0 };

      entry.count++;
      counts.set(song.id, entry);
    }

    /**
     * The history is newest first, and the sort keeps that order for equal counts.
     */
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, SEEDS)
      .map((entry) => entry.song);
  }

  /**
   * Songs like the ones that the user plays most, without songs that the user played and
   * without the artists that the radio skips. A seed that MusicBrainz or ListenBrainz does not
   * know is left out. `undefined`: no seed is known.
   */
  async discover(): Promise<PopularSong[] | undefined> {
    const seeds = this.seeds;
    const rows = [];

    for (const song of seeds) {
      const recording = await this.recordingOf(song).catch(() => undefined);

      if (recording) rows.push(similarRows(recording).catch(() => undefined));
    }

    const found = (await Promise.all(rows)).filter((list) => list !== undefined);

    if (!found.length) return undefined;

    const played = this.history.entries.map(({ song }) => namesOf(song));
    const skip = (song: PopularSong) =>
      this.blocklist.blockedArtistOf({ author: song.artist, title: song.title }) !== undefined;

    return discoverIn(found, played, skip);
  }
}
