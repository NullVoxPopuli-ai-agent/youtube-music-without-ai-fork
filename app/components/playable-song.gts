import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { SongActions } from "#components/song-actions.gts";
import { SongRow } from "#components/song-row.gts";

import type RadioService from "#services/radio.ts";
import type { Song } from "#utils/youtube.ts";

interface Signature {
  Args: {
    id: string;
    /**
     * What a list already knows about the song, for example from the history.
     */
    song?: Song;
    /**
     * By default, Play plays the song now, and then the queue goes on.
     */
    onPlay?: () => void;
  };
  Blocks: {
    /**
     * Before the Play button, such as the time of a play.
     */
    default: [];
  };
}

/**
 * A song row with Play and the ⋮ menu. A song that the radio skips has no Play.
 */
export class PlayableSong extends Component<Signature> {
  @service declare radio: RadioService;

  play = () => {
    if (this.args.onPlay) this.args.onPlay();
    else this.radio.playNow(this.args.id);
  };

  <template>
    <SongRow @id={{@id}} @song={{@song}} as |skipped|>
      <span class="controls">
        {{yield}}
        {{#if skipped}}
          {{! Keeps the buttons in line with the rows that have Play. }}
          <span class="play"></span>
        {{else}}
          <Button class="play" @variant="bare" @onClick={{this.play}}>Play</Button>
        {{/if}}
        <SongActions @id={{@id}} />
      </span>
    </SongRow>

    <style scoped>
      .controls {
        display: inline-flex;
        align-items: center;
        gap: var(--gap-1);
      }

      .controls .play {
        min-inline-size: 3.5rem;
      }
    </style>
  </template>
}
