import Service, { service } from "@ember/service";

import { type Lyrics, searchLyrics } from "#utils/lrclib.ts";
import { artistNameOf, cleanTitle, isTopicChannel, songTitleOf } from "#utils/youtube.ts";

import type SongsService from "#services/songs.ts";

/**
 * The lyrics of songs, from LRCLIB.
 */
export default class LyricsService extends Service {
  @service declare songs: SongsService;

  /**
   * The lyrics of a song, by its title without "(Official Video)" and the like, and its artist.
   * A music video's title often starts with the artist, "Artist - Title", and its channel
   * can be a label's, so the title names the artist then.
   */
  async of(id: string): Promise<Lyrics[]> {
    const song = await this.songs.lookup(id);

    if (!song) throw new Error("YouTube does not describe this song, so its lyrics are unknown.");

    const title = songTitleOf(song);
    const named = title === song.title || isTopicChannel(song.author);
    const artist = named ? artistNameOf(song.author) : (song.title.split(" - ")[0] as string);

    return searchLyrics(cleanTitle(title), artist.trim());
  }
}
