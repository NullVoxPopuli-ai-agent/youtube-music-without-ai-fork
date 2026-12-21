import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import type RadioService from "#services/radio.ts";

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = String(whole % 60).padStart(2, "0");

  return `${minutes}:${rest}`;
}

/**
 * The time of the song that plays, with a bar that seeks.
 */
export class Scrubber extends Component {
  @service declare radio: RadioService;

  /**
   * While the user drags, the bar shows the drag, not the player.
   */
  @tracked dragged: number | undefined;

  get time() {
    return this.dragged ?? this.radio.time;
  }

  get duration() {
    return this.radio.duration;
  }

  drag = (event: Event) => {
    this.dragged = Number((event.target as HTMLInputElement).value);
  };

  seek = (event: Event) => {
    const time = Number((event.target as HTMLInputElement).value);

    this.dragged = undefined;
    this.radio.seek(time);
  };

  <template>
    <div class="scrubber" data-test-scrubber>
      <input
        type="range"
        min="0"
        max={{this.duration}}
        step="1"
        value={{this.time}}
        disabled={{if this.duration false true}}
        aria-label="Song position"
        aria-valuetext="{{clock this.time}} of {{clock this.duration}}"
        {{on "input" this.drag}}
        {{on "change" this.seek}}
      />
      <span class="times">
        <span>{{clock this.time}}</span>
        <span>{{clock this.duration}}</span>
      </span>
    </div>

    <style scoped>
      .scrubber {
        display: grid;
        gap: 0;
        inline-size: 100%;
      }

      input {
        inline-size: 100%;
        margin: 0;
        accent-color: var(--color-primary);
        cursor: pointer;
      }

      input:disabled {
        cursor: default;
      }

      .times {
        display: flex;
        justify-content: space-between;
        font-size: 0.75rem;
        font-variant-numeric: tabular-nums;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      /**
       * In a short Now playing tile, the times go beside the bar, not under it.
       */
      @container now-playing (height < 30rem) {
        .scrubber {
          grid-template-columns: auto minmax(0, 1fr) auto;
          align-items: center;
          gap: var(--gap-2);
        }

        .times {
          display: contents;
        }

        .times > :first-child {
          order: -1;
        }
      }
    </style>
  </template>
}
