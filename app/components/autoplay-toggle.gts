import Component from "@glimmer/component";
import { service } from "@ember/service";

import type RadioService from "#services/radio.ts";

/**
 * Autoplay, in the header: at the end of the queue, a new mix of similar songs starts.
 */
export class AutoplayToggle extends Component {
  @service declare radio: RadioService;

  toggle = (event: Event) => {
    this.radio.setAutoplay((event.target as HTMLInputElement).checked);
  };

  <template>
    <label class="autoplay" title="At the end of the queue, keep playing similar songs">
      <input
        type="checkbox"
        checked={{this.radio.autoplay}}
        {{on "change" this.toggle}}
        data-test-autoplay
      />
      Autoplay
    </label>

    <style scoped>
      .autoplay {
        display: inline-flex;
        align-items: center;
        gap: var(--gap-1);
        font-size: 0.875rem;
        white-space: nowrap;
        cursor: pointer;
      }
    </style>
  </template>
}
