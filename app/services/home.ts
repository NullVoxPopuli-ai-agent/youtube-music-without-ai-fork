import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import { type Found, songFromFound } from "#utils/google.ts";
import { popularRecordings, type PopularSong } from "#utils/listenbrainz.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type SimilarService from "#services/similar.ts";
import type SongsService from "#services/songs.ts";

const DISCOVER_KEY = "radio-filter/discover";

/**
 * A new Discover list costs up to 10 MusicBrainz calls, so it is made once a day.
 */
const DISCOVER_MS = 24 * 60 * 60 * 1000;

export interface Discover {
  /**
   * `history`: songs like the ones that the user played. `week`: the songs that ListenBrainz
   * users played most this week, for a browser with no history yet.
   */
  from: "history" | "week";
  songs: PopularSong[];
}

interface SavedDiscover extends Discover {
  at: number;
}

/**
 * The country of the browser's language, for YouTube's chart: "en-US" is "US".
 */
function regionOf(language: string): string {
  const region = new Intl.Locale(language).maximize().region;

  return region ?? "US";
}

/**
 * The shelves of the Home tile that come from other sites: the top music videos on YouTube,
 * and Discover, from ListenBrainz.
 */
export default class HomeService extends Service {
  @service declare account: AccountService;
  @service declare similar: SimilarService;
  @service declare songs: SongsService;

  @tracked top: Promise<Found[]> | undefined;
  @tracked discover: Promise<Discover> | undefined;

  /**
   * MusicBrainz and ListenBrainz need no sign-in and cost no YouTube quota, so the shelf loads
   * when the app starts, once the user has accepted the privacy policy.
   */
  loadDiscover = () => {
    if (this.discover) return;

    const saved = readStored<SavedDiscover>(DISCOVER_KEY);

    this.discover =
      saved && Date.now() - saved.at < DISCOVER_MS
        ? Promise.resolve({ from: saved.from, songs: saved.songs })
        : this.#makeDiscover();

    /**
     * The shelf shows the error. Without the Home tile, nothing reads it.
     */
    this.discover.catch(() => undefined);
  };

  /**
   * Forgets the Discover list, which comes from the history.
   */
  clearDiscover() {
    this.discover = undefined;
    writeStored(DISCOVER_KEY, null);
  }

  async #makeDiscover(): Promise<Discover> {
    const fromHistory = await this.similar.discover();
    const discover: Discover = fromHistory?.length
      ? { from: "history", songs: fromHistory }
      : { from: "week", songs: await popularRecordings() };

    writeStored(DISCOVER_KEY, { ...discover, at: Date.now() });

    return discover;
  }

  /**
   * Loads the chart when the account is signed in, for example right after a sign-in.
   */
  loadTop = () => {
    if (!this.account.signedIn) return;

    this.top = this.account.topMusic(regionOf(navigator.language)).then((songs) => {
      this.songs.know(songs.map(songFromFound));

      return songs;
    });
  };

  /**
   * Call it from a click: it opens Google's sign-in window first.
   */
  signInAndLoadTop = async () => {
    await this.account.ensureSignedIn();
    this.loadTop();
  };
}
