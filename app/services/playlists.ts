import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import type AccountService from "#services/account.ts";
import type { Playlist } from "#utils/google.ts";

/**
 * "Add to playlist": the song that the picker is for, and the playlists of the account.
 */
export default class PlaylistsService extends Service {
  @service declare account: AccountService;

  /**
   * The song to add. The picker dialog is open while this is set.
   */
  @tracked pickingFor: string | undefined;

  /**
   * Read once for each sign-in, because the list costs a call.
   */
  @tracked list: Promise<Playlist[]> | undefined;
  #listToken: string | undefined;

  @tracked adding: Promise<Playlist> | undefined;

  /**
   * Call it from a click: without a sign-in, it opens Google's sign-in window first.
   */
  pick = async (videoId: string) => {
    await this.account.ensureSignedIn();

    if (!this.list || this.#listToken !== this.account.token) {
      this.#listToken = this.account.token;
      this.list = this.account.playlists();
    }

    /**
     * The dialog takes the focus when it opens. A menu that is still open then changes
     * its own state during that render, so the dialog opens after the menu closes.
     */
    await new Promise((resolve) => setTimeout(resolve));

    this.adding = undefined;
    this.pickingFor = videoId;
  };

  add = (playlist: Playlist) => {
    const videoId = this.pickingFor;

    if (!videoId) return;

    this.adding = this.account.addToPlaylist(playlist.id, videoId).then(() => playlist);
  };

  close = () => {
    this.pickingFor = undefined;
  };
}
