import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { SongActions } from "#components/song-actions.gts";
import { SongRow } from "#components/song-row.gts";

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
              <SongRow @id={{entry.song.id}} @song={{entry.song}} as |skipped|>
                <span class="controls">
                  <span class="when">{{when entry.at}}</span>
                  {{#if skipped}}
                    <span class="play"></span>
                  {{else}}
                    <Button
                      class="play"
                      @variant="bare"
                      @onClick={{fn this.radio.playNow entry.song.id}}
                    >Play</Button>
                  {{/if}}
                  <SongActions @id={{entry.song.id}} />
                </span>
              </SongRow>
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

      .controls {
        display: inline-flex;
        align-items: center;
        gap: var(--gap-1);
      }

      .controls .play {
        min-inline-size: 3.5rem;
      }

      .when,
      .empty {
        font-size: 0.8125rem;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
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
