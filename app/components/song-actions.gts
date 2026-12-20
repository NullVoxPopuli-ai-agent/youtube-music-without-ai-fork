import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import { ToggleButton } from "nvp.ui/toggle-button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SongMenu } from "#components/song-menu.gts";
import FlaggedIcon from "~icons/material-symbols/flag";
import FlagIcon from "~icons/material-symbols/flag-outline";
import DislikedIcon from "~icons/material-symbols/thumb-down";
import DislikeIcon from "~icons/material-symbols/thumb-down-outline";

import type AccountService from "#services/account.ts";
import type FlagsService from "#services/flags.ts";
import type RatingsService from "#services/ratings.ts";

interface Signature {
  Element: HTMLSpanElement;
  Args: {
    id: string;
    /**
     * The flag is for songs that have not played yet. A list of skipped songs does not need it.
     */
    flag?: boolean;
  };
}

/**
 * The buttons that each list of songs has: a "suspected AI" flag, a thumbs down,
 * and the "more" menu with the other actions.
 */
export class SongActions extends Component<Signature> {
  @service declare account: AccountService;
  @service declare flags: FlagsService;
  @service declare ratings: RatingsService;

  @tracked rating: Promise<void> | undefined;

  get flagged() {
    return this.flags.has(this.args.id);
  }

  /**
   * The rating that this browser knows. A call to YouTube for each song in a list costs too much quota.
   */
  get disliked() {
    return this.ratings.known(this.args.id) === "dislike";
  }

  get noRating() {
    return this.account.configured ? undefined : "Google sign-in is not set up for this app yet";
  }

  get error() {
    const error = this.rating ? getPromiseState(this.rating).error : undefined;

    return error ? (error.original as Error | undefined)?.message : undefined;
  }

  toggleFlag = () => this.flags.toggle(this.args.id);

  toggleDislike = () => {
    this.rating = this.ratings.rate(this.args.id, this.disliked ? "none" : "dislike");
  };

  <template>
    <span class="actions" ...attributes>
      {{#if @flag}}
        <ToggleButton
          @variant="bare"
          @pressed={{this.flagged}}
          @tooltip={{if this.flagged "Remove the suspected AI flag" "Flag as suspected AI"}}
          @onClick={{this.toggleFlag}}
          aria-label="Suspected AI"
          data-test-flag={{@id}}
        >
          {{#if this.flagged}}
            <FlaggedIcon aria-hidden="true" />
          {{else}}
            <FlagIcon aria-hidden="true" />
          {{/if}}
        </ToggleButton>
      {{/if}}
      <ToggleButton
        @variant="bare"
        @pressed={{this.disliked}}
        @tooltip={{if this.disliked "Take the thumbs down back" "Thumbs down on YouTube, and skip"}}
        @disabled={{this.noRating}}
        @onClick={{this.toggleDislike}}
        aria-label="Thumbs down"
        data-test-thumbs-down={{@id}}
      >
        {{#if this.disliked}}
          <DislikedIcon aria-hidden="true" />
        {{else}}
          <DislikeIcon aria-hidden="true" />
        {{/if}}
      </ToggleButton>
      <SongMenu @id={{@id}} />
      {{#if this.error}}
        <span class="error" role="alert">{{this.error}}</span>
      {{/if}}
    </span>

    <style scoped>
      .actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: end;
        gap: var(--gap-1);
      }

      .actions :global(svg) {
        inline-size: 1.25rem;
        block-size: 1.25rem;
      }

      .error {
        flex-basis: 100%;
        font-size: 0.75rem;
        color: var(--color-danger-text);
        text-align: end;
      }
    </style>
  </template>
}
