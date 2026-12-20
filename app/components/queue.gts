import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { SongRow } from "#components/song-row.gts";

import type RadioService from "#services/radio.ts";

/**
 * The song that plays, and the rest of the mix.
 */
export class Queue extends Component {
  @service declare radio: RadioService;

  /**
   * The positions in the playlist, so a click can play a song.
   */
  get upNext() {
    const start = this.radio.index + 1;

    return this.radio.upNext.map((id, offset) => ({ id, index: start + offset }));
  }

  <template>
    <section class="queue" aria-labelledby="now-playing">
      <h2 id="now-playing">Now playing</h2>
      {{#if this.radio.current}}
        <SongRow @id={{this.radio.current}} data-test-current>
          <Button @onClick={{this.radio.skip}}>Skip</Button>
        </SongRow>
      {{else}}
        <p class="empty">Nothing yet.</p>
      {{/if}}
    </section>

    <section class="queue" aria-labelledby="up-next">
      <h2 id="up-next">Up next</h2>
      {{#if this.upNext.length}}
        <ol class="list">
          {{#each this.upNext key="id" as |item|}}
            <li>
              <SongRow @id={{item.id}} as |blocked|>
                {{#unless blocked}}
                  <Button @variant="bare" @onClick={{fn this.radio.playAt item.index}}>Play</Button>
                {{/unless}}
              </SongRow>
            </li>
          {{/each}}
        </ol>
      {{else}}
        <p class="empty">The mix shows here when it loads.</p>
      {{/if}}
    </section>

    <style scoped>
      .queue h2 {
        margin-block: 0 var(--gap-1);
        font-size: 1rem;
      }

      .list {
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .empty {
        margin: 0;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }
    </style>
  </template>
}
