import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import type AccountService from "#services/account.ts";

/**
 * Sign-in for thumbs up and thumbs down. Without it, the radio still skips songs.
 */
export class AccountButton extends Component {
  @service declare account: AccountService;

  get error() {
    const promise = this.account.signingIn;
    const error = promise ? getPromiseState(promise).error : undefined;

    return error ? (error.original as Error | undefined)?.message : undefined;
  }

  <template>
    {{#if this.account.signedIn}}
      <Button @variant="bare" @onClick={{this.account.signOut}}>Sign out</Button>
    {{else if this.account.configured}}
      <Button
        @variant="primary"
        @onClick={{this.account.signIn}}
        @tooltip="Sign in with Google to give thumbs up and thumbs down on YouTube"
        data-test-sign-in
      >Sign in</Button>
    {{else}}
      <Button @disabled="Google sign-in is not set up for this app yet. See CONTRIBUTING.md.">Sign
        in</Button>
    {{/if}}
    {{#if this.error}}
      <span class="error" role="alert">{{this.error}}</span>
    {{/if}}

    <style scoped>
      .error {
        color: var(--color-danger);
        font-size: 0.875rem;
      }
    </style>
  </template>
}
