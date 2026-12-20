import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { SongRow } from "#components/song-row.gts";

import type RadioService from "#services/radio.ts";

/**
 * The rest of the mix, after the song that plays.
 */
export class UpNext extends Component {
  @service declare radio: RadioService;

  /**
   * The positions in the playlist, so a click can play a song.
   */
  get upNext() {
    const start = this.radio.index + 1;

    return this.radio.upNext.map((id, offset) => ({ id, index: start + offset }));
  }

  <template>
    <div class="queue" data-test-up-next>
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
    </div>

    <style scoped>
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
