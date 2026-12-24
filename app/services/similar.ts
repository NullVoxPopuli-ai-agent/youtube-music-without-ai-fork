import Service, { service } from "@ember/service";

import { similarRecordings, type SimilarSong } from "#utils/listenbrainz.ts";
import { findRecording } from "#utils/musicbrainz.ts";
import { artistOf, cleanTitle, songTitleOf } from "#utils/youtube.ts";

import type CreditsService from "#services/credits.ts";
import type SongsService from "#services/songs.ts";

/**
 * Songs that people listen to together with a song, from ListenBrainz.
 */
export default class SimilarService extends Service {
  @service declare credits: CreditsService;
  @service declare songs: SongsService;

  /**
   * ListenBrainz knows songs by their MusicBrainz recording. The Song credits tile may have
   * found it already, and else MusicBrainz finds it by the title and the artist.
   */
  async of(id: string): Promise<SimilarSong[]> {
    const song = await this.songs.lookup(id);

    if (!song)
      throw new Error("YouTube does not describe this song, so the app cannot look it up.");

    const title = cleanTitle(songTitleOf(song));
    const artist = artistOf(song);
    const recording =
      this.credits.knownFromMusicBrainz(id)?.id ?? (await findRecording(title, artist));

    if (!recording)
      throw new Error("MusicBrainz does not know this song, so ListenBrainz cannot look it up.");

    return similarRecordings({ id: recording, title, artist });
  }
}
