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

  get signInHint() {
    const { waiting } = this;

    if (waiting === 0) return "Sign in with Google to like and dislike songs on YouTube";
    if (waiting === 1) return "Sign in with Google to send the dislike of 1 skipped song";

    return `Sign in with Google to send the dislikes of ${waiting} skipped songs`;
  }

  <template>
    {{#if this.account.signedIn}}
      <Button @variant="bare" @onClick={{this.account.signOut}}>Sign out</Button>
    {{else if this.account.configured}}
      <Button
        @variant="primary"
        @onClick={{this.dislikes.signInAndSend}}
        @tooltip={{this.signInHint}}
        data-test-sign-in
      >
        Sign in
        {{#if this.waiting}}
          ({{this.waiting}})
        {{/if}}
      </Button>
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
