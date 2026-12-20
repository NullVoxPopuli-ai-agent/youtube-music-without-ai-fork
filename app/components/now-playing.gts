import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Badge } from "nvp.ui/badge";
import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { StartForm } from "#components/start-form.gts";
import PauseIcon from "~icons/material-symbols/pause-rounded";
import PlayIcon from "~icons/material-symbols/play-arrow-rounded";
import NextIcon from "~icons/material-symbols/skip-next-rounded";
import PreviousIcon from "~icons/material-symbols/skip-previous-rounded";

import type DislikesService from "#services/dislikes.ts";
import type RadioService from "#services/radio.ts";

/**
 * The song that plays, its controls, and the last song that the radio skipped.
 * The `Player` shows over the screen of this tile.
 */
export class NowPlaying extends Component {
  @service declare radio: RadioService;
  @service declare dislikes: DislikesService;

  get state() {
    const id = this.radio.current;

    return id ? getPromiseState(this.radio.match(id)) : undefined;
  }

  get song() {
    return this.state?.resolved?.song;
  }

  get artist() {
    return this.state?.resolved?.artist;
  }

  get lastSkipped() {
    return this.dislikes.entries[0];
  }

  get noPlayer() {
    return this.radio.player ? undefined : "Start a radio first";
  }

  <template>
    <div class="now" data-test-now-playing>
      <div class="screen">
        {{#unless this.radio.seed}}
          <p class="hint">Paste a song link below to start a radio.</p>
        {{/unless}}
      </div>

      <div class="song">
        {{#if this.song}}
          <p class="title" data-test-now-title>{{this.song.title}}</p>
          <p class="author">{{this.song.author}}</p>
        {{else if this.radio.current}}
          <p class="title muted">Looking up…</p>
        {{else}}
          <p class="title muted">Nothing plays yet</p>
        {{/if}}
        {{#if this.artist}}
          <Badge data-test-listed>Zoundhub rating {{this.artist.rating}}</Badge>
        {{/if}}
      </div>

      <div class="controls" role="group" aria-label="Player controls">
        <Button
          @variant="bare"
          @tooltip="Previous"
          @disabled={{this.noPlayer}}
          @onClick={{this.radio.previous}}
          aria-label="Previous"
        >
          <PreviousIcon aria-hidden="true" />
        </Button>
        <Button
          @variant="primary"
          @tooltip={{if this.radio.playing "Pause" "Play"}}
          @disabled={{this.noPlayer}}
          @onClick={{this.radio.togglePlay}}
          aria-label={{if this.radio.playing "Pause" "Play"}}
          class="play"
          data-test-play-pause
        >
          {{#if this.radio.playing}}
            <PauseIcon aria-hidden="true" />
          {{else}}
            <PlayIcon aria-hidden="true" />
          {{/if}}
        </Button>
        <Button
          @variant="bare"
          @tooltip="Skip"
          @disabled={{this.noPlayer}}
          @onClick={{this.radio.skip}}
          aria-label="Skip"
        >
          <NextIcon aria-hidden="true" />
        </Button>
      </div>

      {{#if this.lastSkipped}}
        <p class="skipped" data-test-last-skipped>
          Last skipped:
          {{this.lastSkipped.song.title}}
          ({{this.lastSkipped.artist.name}}, rating
          {{this.lastSkipped.artist.rating}})
        </p>
      {{/if}}

      <StartForm />
    </div>

    <style scoped>
      .now {
        display: grid;
        gap: var(--gap-3);
        align-content: start;
      }

      /**
       * The Player shows over this box. It stays at the top while the tile scrolls,
       * because the player is not part of the scroll.
       */
      .screen {
        anchor-name: --radio-screen;
        position: sticky;
        top: 0;
        z-index: 1;
        display: grid;
        place-content: center;
        aspect-ratio: 16 / 9;
        inline-size: 100%;
        max-block-size: 60dvh;
        border-radius: var(--radius);
        background: color-mix(in oklab, var(--color-page-background), var(--color-text) 10%);
      }

      .hint {
        margin: 0;
        padding: var(--padding-3);
        text-align: center;
      }

      .song {
        display: grid;
        justify-items: center;
        gap: var(--gap-1);
        text-align: center;
        min-inline-size: 0;
      }

      .song p {
        margin: 0;
        max-inline-size: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .title {
        font-size: 1.25rem;
        font-weight: 600;
      }

      .author,
      .muted,
      .skipped,
      .hint {
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .controls {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: var(--gap-3);
      }

      .controls :global(svg) {
        inline-size: 2rem;
        block-size: 2rem;
      }

      .controls .play {
        border-radius: 50%;
        padding: var(--padding-2);
      }

      .skipped {
        margin: 0;
        font-size: 0.875rem;
        text-align: center;
      }
    </style>
  </template>
}
