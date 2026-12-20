import Component from "@glimmer/component";
import { service } from "@ember/service";

import { getPromiseState } from "reactiveweb/get-promise-state";

import type BlocklistService from "#services/blocklist.ts";

const numbers = new Intl.NumberFormat();

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function count(value: number) {
  return numbers.format(value);
}

function date(value: string) {
  return dates.format(new Date(value));
}

const RATINGS = [
  { value: 5, label: "Very likely AI" },
  { value: 4, label: "Likely AI or more (Zoundhub's AI flag)" },
  { value: 3, label: "Maybe AI or more" },
  { value: 2, label: "Unlikely AI or more" },
  { value: 1, label: "Every artist on the list" },
];

/**
 * Which ratings of the Zoundhub list the radio skips.
 */
export class ListSettings extends Component {
  @service declare blocklist: BlocklistService;

  get state() {
    return getPromiseState(this.blocklist.list);
  }

  get update() {
    const { update } = this.blocklist;

    return update ? getPromiseState(update) : undefined;
  }

  change = (event: Event) => {
    this.blocklist.minRating = Number((event.target as HTMLSelectElement).value);
  };

  <template>
    <div class="settings">
      <p class="about">
        Zoundhub guesses how likely it is that an artist makes music with AI. A guess can be wrong,
        so Undo takes an artist off the list.
      </p>

      <label for="min-rating">Skip artists that are</label>
      <select id="min-rating" {{on "change" this.change}}>
        {{#each RATINGS as |rating|}}
          <option
            value={{rating.value}}
            selected={{eq rating.value this.blocklist.minRating}}
          >{{rating.label}}</option>
        {{/each}}
      </select>

      <p class="status" data-test-list-status>
        {{#if this.state.isLoading}}
          Loading the Zoundhub list…
        {{else if this.state.error}}
          The artist list did not load. The radio plays every song.
        {{else if this.state.resolved}}
          {{count this.state.resolved.total}}
          artists on the list, from
          {{date this.state.resolved.updated}}.
        {{/if}}
        {{#if this.update.isLoading}}
          Checking zoundhub.com for a newer list…
        {{else if this.update.error}}
          zoundhub.com did not answer, so the radio uses the list in the app.
        {{else if (eq this.update.resolved "updated")}}
          zoundhub.com had a newer list, and the radio uses it now.
        {{/if}}
        {{#if this.blocklist.allowed.size}}
          {{this.blocklist.allowed.size}}
          taken off with Undo.
        {{/if}}
      </p>
    </div>

    <style scoped>
      .settings {
        display: grid;
        gap: var(--gap-1);
      }

      .about,
      .status {
        margin: 0;
        font-size: 0.875rem;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }
    </style>
  </template>
}
