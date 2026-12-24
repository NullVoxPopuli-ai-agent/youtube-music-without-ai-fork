import Component from "@glimmer/component";
import { service } from "@ember/service";

import { ArtistLink } from "#components/artist-link.gts";
import { LevelBars } from "#components/level-bars.gts";
import PauseIcon from "~icons/material-symbols/pause-rounded";
import PlayIcon from "~icons/material-symbols/play-arrow-rounded";

import type RadioService from "#services/radio.ts";
import type { Song } from "#utils/youtube.ts";

/**
 * A song on a shelf of the Home tile. A click starts a radio from it.
 * The song that the radio has now shows level bars and Pause on its cover, and a click pauses it.
 */
export class SongCard extends Component<{
  Element: HTMLDivElement;
  Args: { song: Song; onPlay: (id: string) => void };
}> {
  @service declare radio: RadioService;

  get current() {
    return this.radio.current === this.args.song.id;
  }

  /**
   * Only the card of the song that the radio has needs a label: the title alone does not
   * say that a click pauses it.
   */
  get label() {
    if (!this.current) return undefined;

    return `${this.radio.playing ? "Pause" : "Play"} ${this.args.song.title}`;
  }

  play = () => {
    if (this.current) this.radio.togglePlay();
    else this.args.onPlay(this.args.song.id);
  };

  <template>
    <div class="card" ...attributes>
      <button
        type="button"
        class="play"
        aria-label={{this.label}}
        data-test-song-card={{@song.id}}
        {{on "click" this.play}}
      >
        <span class="cover">
          {{#if @song.thumbnail}}
            <img class="art" src={{@song.thumbnail}} alt="" loading="lazy" />
          {{else}}
            <span class="art"></span>
          {{/if}}
          {{#if this.current}}
            <span class="now">
              <LevelBars class="levels" @playing={{this.radio.playing}} />
              {{#if this.radio.playing}}
                <PauseIcon class="icon" aria-hidden="true" />
              {{else}}
                <PlayIcon class="icon" aria-hidden="true" />
              {{/if}}
            </span>
          {{/if}}
        </span>
        <span class="title">{{@song.title}}</span>
      </button>
      <span class="author"><ArtistLink @song={{@song}} /></span>
    </div>

    <style scoped>
      .card {
        display: grid;
        align-content: start;
        gap: var(--gap-1);
        inline-size: 9rem;
        flex: none;
      }

      .play {
        display: grid;
        gap: var(--gap-1);
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        text-align: start;
        cursor: pointer;
      }

      .art {
        display: block;
        inline-size: 100%;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        border-radius: var(--radius);
        background: color-mix(in oklab, var(--color-text) 10%, transparent);
      }

      .cover {
        position: relative;
        display: block;
      }

      /**
       * Over the cover of the song that the radio has now, as on the rows of the lists.
       */
      .now {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        overflow: hidden;
        border-radius: var(--radius);
        background: color-mix(in oklab, black 45%, transparent);
        color: white;
        font-size: 1.75rem;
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

      .play:hover .title {
        text-decoration: underline;
      }

      .title,
      .author {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .title {
        font-size: 0.875rem;
      }

      .author {
        font-size: 0.8125rem;
        color: var(--color-muted-text);
      }
    </style>
  </template>
}
