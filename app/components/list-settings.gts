import Component from "@glimmer/component";
import { service } from "@ember/service";

import { getPromiseState } from "reactiveweb/get-promise-state";

import type BlocklistService from "#services/blocklist.ts";

const numbers = new Intl.NumberFormat();

function count(value: number) {
  return numbers.format(value);
}

const RATINGS = [
  { value: 5, label: "5 only" },
  { value: 4, label: "4 and up (Zoundhub's AI flag)" },
  { value: 3, label: "3 and up" },
  { value: 2, label: "2 and up" },
  { value: 1, label: "Every listed artist" },
];

/**
 * Which ratings of the Zoundhub list the radio skips.
 */
export class ListSettings extends Component {
  @service declare blocklist: BlocklistService;

  get state() {
    return getPromiseState(this.blocklist.list);
  }

  change = (event: Event) => {
    this.blocklist.minRating = Number((event.target as HTMLSelectElement).value);
  };

  <template>
    <section class="settings" aria-labelledby="block-list">
      <h2 id="block-list">Block list</h2>
      <p class="about">
        Zoundhub rates artists from 1 to 5 by signs of AI-made music. The rating is a guess, so Undo
        takes an artist off the list.
      </p>

      <label for="min-rating">Skip artists rated</label>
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
          The Zoundhub list did not load. The radio plays every song.
        {{else if this.state.resolved}}
          {{count this.state.resolved.total}}
          artists on the list.
        {{/if}}
        {{#if this.blocklist.allowed.size}}
          {{this.blocklist.allowed.size}}
          taken off with Undo.
        {{/if}}
      </p>
    </section>

    <style scoped>
      .settings {
        display: grid;
        gap: var(--gap-1);
      }

      .settings h2 {
        margin: 0;
        font-size: 1rem;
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
