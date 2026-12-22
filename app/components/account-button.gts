import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteText } from "#components/site-link.gts";
import { LIBRARY_TILES } from "#services/tiles.ts";
import { messageOf } from "#utils/errors.ts";

import type AccountService from "#services/account.ts";
import type LibraryService from "#services/library.ts";
import type { LibrarySection } from "#services/library.ts";
import type RadioService from "#services/radio.ts";
import type RatingsService from "#services/ratings.ts";
import type TilesService from "#services/tiles.ts";

/**
 * Sign-in for thumbs up and thumbs down. Without it, the radio still skips songs.
 */
export class AccountButton extends Component {
  @service declare library: LibraryService;
  @service declare radio: RadioService;
  @service declare ratings: RatingsService;
  @service declare tiles: TilesService;

  /**
   * After the sign-in, the open library tiles and the rating of the song that plays load.
   */
  signIn = async () => {
    this.account.signIn();

    try {
      await this.account.signingIn;
    } catch {
      /**
       * The error shows next to the button.
       */
      return;
    }

    for (const tile of LIBRARY_TILES) {
      if (this.tiles.shows(tile)) this.library.load(tile as LibrarySection);
    }

    const current = this.radio.current;

    if (current) void this.ratings.refresh(current).catch(() => undefined);
  };

  @service declare account: AccountService;

  get error() {
    const promise = this.account.signingIn;

    return messageOf(promise ? getPromiseState(promise).error : undefined);
  }

  <template>
    {{#if this.account.signedIn}}
      <span class="sign-out">
        <Button @variant="bare" @onClick={{this.library.signOut}}>Sign out</Button>
      </span>
    {{else if this.account.configured}}
      <Button
        @variant="primary"
        @onClick={{this.signIn}}
        @tooltip="Sign in with Google to give thumbs up and thumbs down on YouTube"
        data-test-sign-in
      >Sign in</Button>
    {{else}}
      <Button @disabled="Google sign-in is not set up for this app yet. See CONTRIBUTING.md.">Sign
        in</Button>
    {{/if}}
    {{#if this.error}}
      <span class="error" role="alert"><SiteText @text={{this.error}} /></span>
    {{/if}}

    <style scoped>
      /**
       * When the header shows the ⋮ menu, Sign out is in that menu.
       */
      .sign-out {
        display: contents;
      }

      @container (width < 87rem) {
        .sign-out {
          display: none;
        }
      }

      .error {
        color: var(--color-danger-text);
        font-size: 0.875rem;
      }
    </style>
  </template>
}
