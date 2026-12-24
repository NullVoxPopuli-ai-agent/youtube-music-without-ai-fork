import Component from "@glimmer/component";
import { service } from "@ember/service";

import { LevelBars } from "#components/level-bars.gts";

import type RadioService from "#services/radio.ts";

/**
 * The song that plays, in the header of a phone, over dim level bars that move while it plays.
 * With nothing to play, the app name shows instead.
 */
export class HeaderNowTitle extends Component<{ Element: HTMLParagraphElement }> {
  @service declare radio: RadioService;

  get title() {
    const id = this.radio.current;

    return id ? this.radio.songs.get(id)?.title : undefined;
  }

  <template>
    {{#if this.title}}
      <p class="now" aria-live="polite" data-test-header-now-title ...attributes>
        <LevelBars class="levels" @playing={{this.radio.playing}} />
        <span class="title">{{this.title}}</span>
      </p>
    {{/if}}

    <style scoped>
      .now {
        position: relative;
        display: flex;
        align-items: center;
        min-inline-size: 0;
        block-size: 2.25rem;
        margin: 0;
        padding-inline: var(--padding-2);
        overflow: hidden;
        border-radius: var(--radius);
      }

      .title {
        position: relative;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 600;
      }

      .levels {
        position: absolute;
        inset: 0;
        opacity: 0.12;
      }
    </style>
  </template>
}
