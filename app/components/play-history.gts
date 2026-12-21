import Component from "@glimmer/component";
import { service } from "@ember/service";

import { PlayableSong } from "#components/playable-song.gts";

import type HistoryService from "#services/history.ts";
import type RadioService from "#services/radio.ts";

const times = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const days = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

/**
 * The time for a play of today, and the day for an older one.
 */
function when(at: string) {
  const date = new Date(at);

  return date.toDateString() === new Date().toDateString() ? times.format(date) : days.format(date);
}

/**
 * The songs that played, newest first, in this browser only.
 */
export class PlayHistory extends Component {
  @service declare history: HistoryService;
  @service declare radio: RadioService;

  <template>
    <div class="history" data-test-history>
      {{#if this.history.entries.length}}
        <ol class="list">
          {{#each this.history.entries as |entry|}}
            <li>
              <PlayableSong @id={{entry.song.id}} @song={{entry.song}}>
                <span class="when">{{when entry.at}}</span>
              </PlayableSong>
            </li>
          {{/each}}
        </ol>
      {{else}}
        <p class="empty">Songs that play show here.</p>
      {{/if}}
    </div>

    <style scoped>
      .list {
        margin: 0 calc(-1 * var(--padding-3));
        padding: 0;
        list-style: none;
      }

      .when,
      .empty {
        font-size: 0.8125rem;
        color: var(--color-muted-text);
      }

      .empty {
        margin: 0;
      }

      @media (width < 40rem) {
        .when {
          display: none;
        }
      }
    </style>
  </template>
}
