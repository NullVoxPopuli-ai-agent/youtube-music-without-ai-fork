import Service, { service } from "@ember/service";

import { creditsOfDescription, type DescribedCredits } from "#utils/credits.ts";
import { findRecording, type RecordingCredits, recordingCredits } from "#utils/musicbrainz.ts";
import { readStored, writeStored } from "#utils/storage.ts";
import { artistNameOf, songTitleOf } from "#utils/youtube.ts";

import type AccountService from "#services/account.ts";
import type SongsService from "#services/songs.ts";
import type VersionsService from "#services/versions.ts";

const MUSICBRAINZ_KEY = "radio-filter/musicbrainz";

/**
 * How many songs keep their MusicBrainz credits. One song takes about 2 KB.
 */
const MUSICBRAINZ_KEPT = 200;

/**
 * Who made a song, from YouTube and from MusicBrainz. Every lookup starts from a click.
 */
export default class CreditsService extends Service {
  @service declare account: AccountService;
  @service declare songs: SongsService;
  @service declare versions: VersionsService;

  /**
   * The MusicBrainz credits of each song, oldest first, so a song costs MusicBrainz calls once.
   * `null`: MusicBrainz has no match for the song.
   */
  #known = new Map<string, RecordingCredits | null>(
    readStored<[string, RecordingCredits | null][]>(MUSICBRAINZ_KEY) ?? [],
  );

  /**
   * The credits that YouTube gives a song version in its description. A music video goes through
   * its song version first, which can cost a search. The description costs 1 unit.
   */
  async fromYouTube(id: string): Promise<DescribedCredits | undefined> {
    if (!this.account.configured) {
      throw new Error(
        "YouTube's credits need Google sign-in, which is not set up for this app yet.",
      );
    }

    await this.account.ensureSignedIn();

    const song = await this.songs.lookup(id);
    const songId = song ? await this.versions.songVersionOf(song) : undefined;

    if (!songId)
      throw new Error(
        "The app did not find a song version of this video on YouTube, so it has no credits.",
      );

    const details = await this.account.videoDetails(songId);

    return details ? creditsOfDescription(details.description) : undefined;
  }

  /**
   * The saved MusicBrainz credits of a song. `null`: no match. `undefined`: not looked up yet.
   */
  knownFromMusicBrainz(id: string): RecordingCredits | null | undefined {
    return this.#known.get(id);
  }

  /**
   * The recording on MusicBrainz, by the title and artist of the song version, or else of the video.
   * A song keeps its credits, and a song version with no match keeps that too. Without the song
   * version, the match uses the video's title, so a miss can try again later.
   */
  async fromMusicBrainz(
    id: string,
    described: DescribedCredits | undefined,
  ): Promise<RecordingCredits | undefined> {
    const song = await this.songs.lookup(id);
    const title = described?.title ?? (song ? songTitleOf(song) : undefined);
    const artist = described?.artists[0] ?? (song ? artistNameOf(song.author) : undefined);

    if (!title || !artist) return undefined;

    const recording = await findRecording(title, artist, described?.album);
    const credits = recording ? await recordingCredits(recording) : undefined;

    if (credits || described) this.#keep(id, credits ?? null);

    return credits;
  }

  clear() {
    this.#known.clear();
    writeStored(MUSICBRAINZ_KEY, []);
  }

  #keep(id: string, credits: RecordingCredits | null) {
    const kept = this.#known;

    kept.delete(id);
    kept.set(id, credits);

    for (const old of kept.keys()) {
      if (kept.size <= MUSICBRAINZ_KEPT) break;

      kept.delete(old);
    }

    writeStored(MUSICBRAINZ_KEY, Array.from(kept));
  }
}
