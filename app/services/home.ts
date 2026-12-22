import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import { type Found, songFromFound } from "#utils/google.ts";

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
 * The shelves of the Home tile that need YouTube: the top music videos.
 */
export default class HomeService extends Service {
  @service declare account: AccountService;
  @service declare songs: SongsService;

  @tracked top: Promise<Found[]> | undefined;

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
