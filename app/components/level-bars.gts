import { trustHTML } from "@ember/template";

import type { TOC } from "@ember/component/template-only";

/**
 * Each bar has its own speed and start, so the bars do not move together.
 * The numbers are fixed, so the bars look the same on each visit.
 */
function barsOf(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const duration = 0.7 + ((index * 37) % 11) / 10;
    const delay = -((index * 53) % 17) / 10;

    return trustHTML(`--duration: ${duration}s; --delay: ${delay}s;`);
  });
}

const WIDE = barsOf(32);
const NARROW = barsOf(6);

/**
 * Level bars that move while the song plays, and stand still while it is paused.
 * They fill their box. `@bars="few"` fits a small box, such as a cover.
 */
export const LevelBars: TOC<{
  Element: HTMLSpanElement;
  Args: { playing: boolean; bars?: "many" | "few" };
}> = <template>
  <span
    class="levels {{if @playing 'playing'}}"
    aria-hidden="true"
    data-test-level-bars={{if @playing "playing" "paused"}}
    ...attributes
  >
    {{#each (if (eq @bars "few") NARROW WIDE) as |style|}}
      <span class="bar" style={{style}}></span>
    {{/each}}
  </span>

  <style scoped>
    .levels {
      display: flex;
      align-items: flex-end;
      gap: 2px;
    }

    .bar {
      flex: 1;
      block-size: 100%;
      background: var(--level-color, var(--color-primary));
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
</template>;
