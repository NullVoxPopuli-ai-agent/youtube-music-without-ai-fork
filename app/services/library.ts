import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import { type Found, type Playlist, songFromFound } from "#utils/google.ts";

import type AccountService from "#services/account.ts";
import type SongsService from "#services/songs.ts";

export type LibrarySection = "playlists" | "liked" | "artists";

/**
 * The library of the signed-in account, one tile for each section.
 * A section loads when its tile opens or after a sign-in, never from a render.
 */
export default class LibraryService extends Service {
  @service declare account: AccountService;
  @service declare songs: SongsService;

  @tracked playlists: Promise<Playlist[]> | undefined;
  @tracked liked: Promise<Found[]> | undefined;
  @tracked artists: Promise<Found[]> | undefined;

  /**
   * Loads a section when the account is signed in. Without a sign-in, the tile shows a button.
   */
  load = (section: LibrarySection) => {
    if (!this.account.signedIn) return;

    switch (section) {
      case "playlists":
        this.playlists = this.account.playlists();

        break;
      case "liked":
        this.liked = this.account.likedSongs().then((songs) => {
          this.songs.know(songs.map(songFromFound));

          return songs;
        });

        break;
      case "artists":
        this.artists = this.account.followedArtists();

        break;
    }
  };

  /**
   * The lists belong to one account, so they go away at the sign-out.
   */
  signOut = () => {
    this.account.signOut();
    this.playlists = undefined;
    this.liked = undefined;
    this.artists = undefined;
  };

  /**
   * Call it from a click: it opens Google's sign-in window first.
   */
  signInAndLoad = async (section: LibrarySection) => {
    await this.account.ensureSignedIn();
    this.load(section);
  };
}
