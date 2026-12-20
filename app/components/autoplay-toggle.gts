import Component from "@glimmer/component";
import { service } from "@ember/service";

import type RadioService from "#services/radio.ts";

/**
 * Play options, in the header:
 *
 * - Autoplay: at the end of the queue, a new mix of similar songs starts.
 * - Songs only: song versions over music videos.
 */
export class AutoplayToggle extends Component {
  @service declare radio: RadioService;

  toggle = (event: Event) => {
    this.radio.setAutoplay((event.target as HTMLInputElement).checked);
  };

  toggleSongsOnly = (event: Event) => {
    this.radio.setSongsOnly((event.target as HTMLInputElement).checked);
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
    <label class="autoplay" title="Play song versions, and pass over music videos">
      <input
        type="checkbox"
        checked={{this.radio.songsOnly}}
        {{on "change" this.toggleSongsOnly}}
        data-test-songs-only
      />
      Songs only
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
