import Component from "@glimmer/component";
import { service } from "@ember/service";

import { LevelBars } from "#components/level-bars.gts";
import { SongActions } from "#components/song-actions.gts";
import { SongRow } from "#components/song-row.gts";
import { clock } from "#utils/clock.ts";
import PauseIcon from "~icons/material-symbols/pause-rounded";
import PlayIcon from "~icons/material-symbols/play-arrow-rounded";

import type RadioService from "#services/radio.ts";
import type { Song } from "#utils/youtube.ts";

/**
 * A click on one of these in the row, or in a menu or dialog that renders in the row,
 * belongs to that control and does not play the song.
 */
const CONTROLS =
  "a, button, input, select, textarea, label, summary, dialog, [popover], [role='menu'], [role='menuitem'], [role='button'], [role='dialog'], [tabindex]";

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
     * Before the length of the song, such as the time of a play.
     */
    default: [];
  };
}

/**
 * A song row that plays when clicked, with the ⋮ menu. A song that the radio skips does not play.
 * The song that the radio has now shows level bars and Pause on its cover, and a click pauses it.
 */
export class PlayableSong extends Component<Signature> {
  @service declare radio: RadioService;

  get current() {
    return this.radio.current === this.args.id;
  }

  get pausing() {
    return this.current && this.radio.playing;
  }

  get label() {
    const title = (this.radio.songs.get(this.args.id) ?? this.args.song)?.title;
    const action = this.pausing ? "Pause" : "Play";

    return title ? `${action} ${title}` : action;
  }

  get duration() {
    const seconds = this.radio.songs.durationOf(this.args.id);

    return seconds ? clock(seconds) : undefined;
  }

  play = () => {
    if (this.current) this.radio.togglePlay();
    else if (this.args.onPlay) this.args.onPlay();
    else this.radio.playNow(this.args.id);
  };

  playFromRow = (event: MouseEvent) => {
    const row = event.currentTarget as HTMLElement;
    const control = (event.target as Element).closest(CONTROLS);

    if (row.dataset["blocked"]) return;
    if (control && row.contains(control)) return;
    /**
     * The click that ends a text selection, so the title can be copied.
     */
    if (window.getSelection()?.type === "Range") return;

    this.play();
  };

  <template>
    <SongRow class="playable" @id={{@id}} @song={{@song}} {{on "click" this.playFromRow}}>
      <:cover as |skipped|>
        {{#unless skipped}}
          <button
            type="button"
            class="play {{if this.current 'current'}}"
            aria-label={{this.label}}
            data-test-play={{@id}}
            {{on "click" this.play}}
          >
            {{#if this.current}}
              <LevelBars class="levels" @bars="few" @playing={{this.radio.playing}} />
            {{/if}}
            {{#if this.pausing}}
              <PauseIcon class="icon" aria-hidden="true" />
            {{else}}
              <PlayIcon class="icon" aria-hidden="true" />
            {{/if}}
          </button>
        {{/unless}}
      </:cover>
      <:default>
        <span class="controls">
          {{yield}}
          <span class="duration" data-test-duration>{{this.duration}}</span>
          <SongActions @id={{@id}} />
        </span>
      </:default>
    </SongRow>

    <style scoped>
      .playable:not([data-blocked]) {
        cursor: pointer;
      }

      /**
       * A layer over the row's own color, so a flagged row keeps its color on hover.
       */
      .playable:not([data-blocked]):hover {
        --hover: color-mix(in oklab, var(--color-text) 7%, transparent);
        background-image: linear-gradient(var(--hover), var(--hover));
      }

      /**
       * The row is what plays, so the ring goes around the row, inside its edge,
       * because the list reaches the edges of the tile.
       */
      .playable:has(.play:focus-visible) {
        box-shadow: var(--ring-shadow-inset);
      }

      .play {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        background: color-mix(in oklab, black 45%, transparent);
        color: white;
        font-size: 1.75rem;
        cursor: pointer;
        opacity: 0;
        transition: opacity 120ms;
        --ring-shadow: none;
      }

      .playable:hover .play,
      .play:focus-visible,
      .play.current {
        opacity: 1;
      }

      .levels {
        position: absolute;
        inset: 0;
        opacity: 0.35;
        --level-color: white;
      }

      .icon {
        position: relative;
      }

      .controls {
        display: inline-flex;
        align-items: center;
        gap: var(--gap-1);
      }

      /**
       * Present when empty, so the ⋮ buttons line up from row to row.
       */
      .duration {
        min-inline-size: 4ch;
        text-align: end;
        font-size: 0.875rem;
        font-variant-numeric: tabular-nums;
        color: var(--color-muted-text);
      }
    </style>
  </template>
}
