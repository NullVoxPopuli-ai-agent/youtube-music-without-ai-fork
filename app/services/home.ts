import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import { type Found, songFromFound } from "#utils/google.ts";
import { popularRecordings, type PopularSong } from "#utils/listenbrainz.ts";

import type AccountService from "#services/account.ts";
import type SongsService from "#services/songs.ts";

/**
 * The country of the browser's language, for YouTube's chart: "en-US" is "US".
 */
function regionOf(language: string): string {
  const region = new Intl.Locale(language).maximize().region;

  return region ?? "US";
}

/**
 * The shelves of the Home tile that come from other sites: the top music videos on YouTube,
 * and the songs that ListenBrainz users play.
 */
export default class HomeService extends Service {
  @service declare account: AccountService;
  @service declare songs: SongsService;

  @tracked top: Promise<Found[]> | undefined;
  @tracked discover: Promise<PopularSong[]> | undefined;

  /**
   * ListenBrainz needs no sign-in and costs no YouTube quota, so the shelf loads when the app
   * starts, once the user has accepted the privacy policy.
   */
  loadDiscover = () => {
    if (this.discover) return;

    this.discover = popularRecordings();

    /**
     * The shelf shows the error. Without the Home tile, nothing reads it.
     */
    this.discover.catch(() => undefined);
  };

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
