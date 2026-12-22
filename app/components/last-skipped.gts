import Component from "@glimmer/component";
import { service } from "@ember/service";

import { aiLabel } from "#utils/ammit.ts";

import type SkipsService from "#services/skips.ts";
import type TilesService from "#services/tiles.ts";

/**
 * The last song that the radio skipped, in the header, on wide screens.
 */
export class LastSkipped extends Component {
  @service declare skips: SkipsService;
  @service declare tiles: TilesService;

  get text() {
    const { last } = this;

    if (!last) return "";

    const reason = last.artist
      ? [last.artist.name, aiLabel(last.artist.confidence)].filter(Boolean).join(", ")
      : "nightcore";

    return `Last skipped: ${last.song.title} (${reason})`;
  }

  open = () => this.tiles.show("skipped");

  get last() {
    return this.skips.entries[0];
  }

  <template>
    {{#if this.last}}
      <button
        type="button"
        class="last"
        title="{{this.text}}. Click to see the skipped songs."
        {{on "click" this.open}}
        data-test-last-skipped
      >{{this.text}}</button>
    {{/if}}

    <style scoped>
      .last {
        flex: 1 1 auto;
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        text-align: start;
        cursor: pointer;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 0.8125rem;
        color: var(--color-muted-text);
      }

      .last:hover {
        text-decoration: underline;
      }

      @media (width < 60rem) {
        .last {
          display: none;
        }
      }
    </style>
  </template>
}
