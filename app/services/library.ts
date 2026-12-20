import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import type AccountService from "#services/account.ts";
import type { Found, Playlist } from "#utils/google.ts";

interface Library {
  playlists: Playlist[];
  liked: Found[];
  artists: Found[];
}

/**
 * The library of the signed-in account: playlists, liked songs, and followed artists.
 * The three reads cost 3 quota units, so they run only when the user asks.
 */
export default class LibraryService extends Service {
  @service declare account: AccountService;

  @tracked loaded: Promise<Library> | undefined;

  /**
   * Call it from a click: without a sign-in, it opens Google's sign-in window first.
   */
  load = () => {
    this.loaded = this.account.ensureSignedIn().then(async () => {
      const [playlists, liked, artists] = await Promise.all([
        this.account.playlists(),
        this.account.likedSongs(),
        this.account.followedArtists(),
      ]);

      return { playlists, liked, artists };
    });
  };
}
