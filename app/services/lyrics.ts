import Service, { service } from "@ember/service";

import { type Lyrics, searchLyrics } from "#utils/lrclib.ts";
import { artistOf, cleanTitle, songTitleOf } from "#utils/youtube.ts";

import type SongsService from "#services/songs.ts";

/**
 * The lyrics of songs, from LRCLIB.
 */
export default class LyricsService extends Service {
  @service declare songs: SongsService;

  /**
   * The lyrics of a song, by its title without "(Official Video)" and the like, and its artist.
   */
  async of(id: string): Promise<Lyrics[]> {
    const song = await this.songs.lookup(id);

    if (!song) throw new Error("YouTube does not describe this song, so its lyrics are unknown.");

    return searchLyrics(cleanTitle(songTitleOf(song)), artistOf(song));
  }
}
