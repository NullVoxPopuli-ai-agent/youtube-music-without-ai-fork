import Component from "@glimmer/component";
import { service } from "@ember/service";

import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteLink } from "#components/site-link.gts";

import type BlocklistService from "#services/blocklist.ts";

const numbers = new Intl.NumberFormat();

/**
 * The list gives a day with no time, which `Date` reads as midnight in UTC.
 */
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

function count(value: number) {
  return numbers.format(value);
}

function date(value: string) {
  return dates.format(new Date(value));
}

/**
 * What the radio skips: which artists of the Ammit list, nightcore, and videos for kids.
 */
export class ListSettings extends Component {
  @service declare blocklist: BlocklistService;

  get state() {
    return getPromiseState(this.blocklist.list);
  }

  change = (event: Event) => {
    this.blocklist.confirmedOnly = (event.target as HTMLSelectElement).value === "confirmed";
  };

  changeNightcore = (event: Event) => {
    this.blocklist.setBanNightcore((event.target as HTMLInputElement).checked);
  };

  changeKids = (event: Event) => {
    this.blocklist.setBanKids((event.target as HTMLInputElement).checked);
  };

  <template>
    <div class="settings">
      <p class="about">
        The
        <SiteLink @name="Ammit" />
        list names artists that make music with AI. People checked the "AI" artists. A program
        picked the "Likely AI" ones and can be wrong, so Undo takes an artist off the list.
      </p>

      <label for="skip-level">Skip artists that are</label>
      <select id="skip-level" {{on "change" this.change}}>
        <option value="all" selected={{not this.blocklist.confirmedOnly}}>AI or likely AI</option>
        <option value="confirmed" selected={{this.blocklist.confirmedOnly}}>AI</option>
      </select>

      <p class="status" data-test-list-status>
        {{#if this.state.isLoading}}
          Loading the
          <SiteLink @name="Ammit" />
          list…
        {{else if this.state.error}}
          The artist list did not load. The radio plays every song.
        {{else if this.state.resolved}}
          {{count this.state.resolved.total}}
          artists on the list, from
          {{date this.state.resolved.updated}}.
        {{/if}}
        {{#if this.blocklist.allowed.size}}
          {{this.blocklist.allowed.size}}
          taken off with Undo.
        {{/if}}
      </p>

      <label class="check">
        <input
          type="checkbox"
          checked={{this.blocklist.banNightcore}}
          {{on "change" this.changeNightcore}}
          data-test-ban-nightcore
        />
        Skip songs with "nightcore" in the title
      </label>

      <label class="check">
        <input
          type="checkbox"
          checked={{this.blocklist.banKids}}
          {{on "change" this.changeKids}}
          data-test-ban-kids
        />
        Skip videos that YouTube marks as made for kids
      </label>
      <p class="about">This needs a sign-in. The history never keeps these videos.</p>
    </div>

    <style scoped>
      .settings {
        display: grid;
        gap: var(--gap-1);
      }

      .check {
        display: flex;
        align-items: center;
        gap: var(--gap-1);
        cursor: pointer;
      }

      .about a {
        color: inherit;
      }

      .about,
      .status {
        margin: 0;
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }
    </style>
  </template>
}
