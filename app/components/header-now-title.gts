import Component from "@glimmer/component";
import { service } from "@ember/service";
import { trustHTML } from "@ember/template";

import type RadioService from "#services/radio.ts";

/**
 * Each bar has its own speed and start, so the bars do not move together.
 * The numbers are fixed, so the bars look the same on each visit.
 */
const BARS = Array.from({ length: 32 }, (_, index) => {
  const duration = 0.7 + ((index * 37) % 11) / 10;
  const delay = -((index * 53) % 17) / 10;

  return trustHTML(`--duration: ${duration}s; --delay: ${delay}s;`);
});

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
      <p
        class="now {{if this.radio.playing 'playing'}}"
        aria-live="polite"
        data-test-header-now-title
        ...attributes
      >
        <span class="levels" aria-hidden="true">
          {{#each BARS as |style|}}
            <span class="bar" style={{style}}></span>
          {{/each}}
        </span>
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
        display: flex;
        align-items: flex-end;
        gap: 2px;
        opacity: 0.12;
      }

      .bar {
        flex: 1;
        block-size: 100%;
        background: var(--color-primary);
        transform: scaleY(0.15);
        transform-origin: bottom;
        animation: level var(--duration) ease-in-out var(--delay) infinite alternate;
        animation-play-state: paused;
      }

      .playing .bar {
        animation-play-state: running;
      }

      @keyframes level {
        0% {
          transform: scaleY(0.15);
        }

        35% {
          transform: scaleY(0.8);
        }

        60% {
          transform: scaleY(0.35);
        }

        100% {
          transform: scaleY(1);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .bar {
          animation: none;
          transform: scaleY(0.4);
        }
      }
    </style>
  </template>
}
