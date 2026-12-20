import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import { modifier } from "ember-modifier";

import type RadioService from "#services/radio.ts";

/**
 * The IFrame API has no event for the time, so the bar reads it this often.
 */
const READ_EVERY_MS = 250;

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

  @tracked time = 0;
  @tracked duration = 0;

  /**
   * While the user drags, the bar shows the drag, not the player.
   */
  @tracked dragging = false;

  read = modifier(() => {
    const timer = setInterval(() => {
      const player = this.radio.player;

      if (!player || this.dragging) return;

      const time = player.getCurrentTime();
      const duration = player.getDuration();

      if (Math.floor(time) !== Math.floor(this.time)) this.time = time;
      if (duration !== this.duration) this.duration = duration;
    }, READ_EVERY_MS);

    return () => clearInterval(timer);
  });

  drag = (event: Event) => {
    this.dragging = true;
    this.time = Number((event.target as HTMLInputElement).value);
  };

  seek = (event: Event) => {
    const time = Number((event.target as HTMLInputElement).value);

    this.time = time;
    this.dragging = false;
    this.radio.seek(time);
  };

  <template>
    <div class="scrubber" {{this.read}} data-test-scrubber>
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
    </style>
  </template>
}
