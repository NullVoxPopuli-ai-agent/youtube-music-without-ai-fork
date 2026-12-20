import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import type AccountService from "#services/account.ts";
import type DislikesService from "#services/dislikes.ts";

/**
 * Sign-in for dislikes. Without it, the radio still skips songs,
 * and the dislikes wait in the list.
 */
export class AccountButton extends Component {
  @service declare account: AccountService;
  @service declare dislikes: DislikesService;

  get error() {
    const promise = this.account.signingIn;
    const error = promise ? getPromiseState(promise).error : undefined;

    return error ? (error.original as Error | undefined)?.message : undefined;
  }

  get waiting() {
    return this.dislikes.waiting.length;
  }

  <template>
    {{#if this.account.signedIn}}
      <Button @variant="bare" @onClick={{this.account.signOut}}>Sign out</Button>
    {{else if this.account.configured}}
      <Button
        @variant="primary"
        @onClick={{this.dislikes.signInAndSend}}
        @tooltip="Sign in with Google so that skipped songs get a dislike on YouTube"
      >
        {{#if this.waiting}}
          Sign in to send
          {{this.waiting}}
          dislikes
        {{else}}
          Sign in
        {{/if}}
      </Button>
    {{else}}
      <Button @disabled="Dislikes need a Google OAuth client id in .env.local. See the README.">Sign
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
