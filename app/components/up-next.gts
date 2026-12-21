import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SongActions } from "#components/song-actions.gts";
import { SongRow } from "#components/song-row.gts";

import type AccountService from "#services/account.ts";
import type RadioService from "#services/radio.ts";

/**
 * The rest of the mix, after the song that plays.
 */
export class UpNext extends Component {
  @service declare account: AccountService;
  @service declare radio: RadioService;

  /**
   * The positions in the queue, so a click can play a song.
   */
  get upNext() {
    const start = this.radio.index + 1;

    return this.radio.upNext.map((id, offset) => ({ id, index: start + offset }));
  }

  get waitingForSignIn() {
    const { waitForSignIn } = this.account;

    return waitForSignIn ? getPromiseState(waitForSignIn).isLoading : false;
  }

  get reading() {
    const { reading } = this.radio;

    return reading ? getPromiseState(reading).isLoading : false;
  }

  <template>
    <div class="queue" data-test-up-next>
      {{#if this.upNext.length}}
        <ol class="list">
          {{#each this.upNext key="id" as |item|}}
            <li>
              <SongRow @id={{item.id}} as |skipped|>
                <span class="controls">
                  {{#if skipped}}
                    {{! Keeps the buttons in line with the rows that have Play. }}
                    <span class="play"></span>
                  {{else}}
                    <Button
                      class="play"
                      @variant="bare"
                      @onClick={{fn this.radio.playAt item.index}}
                    >Play</Button>
                  {{/if}}
                  <SongActions @id={{item.id}} />
                </span>
              </SongRow>
            </li>
          {{/each}}
        </ol>
      {{else if this.waitingForSignIn}}
        <p class="empty" data-test-sign-in-to-load>
          YouTube gives the songs of albums and playlists only after you sign in.
        </p>
        <Button @variant="primary" @onClick={{this.account.signIn}}>Sign in</Button>
      {{else if this.reading}}
        <p class="empty">Loading…</p>
      {{else}}
        <p class="empty">Songs that play next show here.</p>
      {{/if}}
    </div>

    <style scoped>
      /**
       * Out to the edges of the tile, so a row lines up with the tile title
       * and the color of a flagged row fills the width.
       */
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

      .empty {
        margin: 0 0 var(--gap-2);
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }
    </style>
  </template>
}
