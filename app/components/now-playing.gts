import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";
import { trustHTML } from "@ember/template";

import { Badge } from "nvp.ui/badge";
import { Button } from "nvp.ui/button";
import { ToggleButton } from "nvp.ui/toggle-button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { Scrubber } from "#components/scrubber.gts";
import { aspectOf, WIDE } from "#utils/youtube.ts";
import FlaggedIcon from "~icons/material-symbols/flag";
import FlagIcon from "~icons/material-symbols/flag-outline";
import PauseIcon from "~icons/material-symbols/pause-rounded";
import PlayIcon from "~icons/material-symbols/play-arrow-rounded";
import NextIcon from "~icons/material-symbols/skip-next-rounded";
import PreviousIcon from "~icons/material-symbols/skip-previous-rounded";
import DislikedIcon from "~icons/material-symbols/thumb-down";
import DislikeIcon from "~icons/material-symbols/thumb-down-outline";
import LikedIcon from "~icons/material-symbols/thumb-up";
import LikeIcon from "~icons/material-symbols/thumb-up-outline";

import type AccountService from "#services/account.ts";
import type FlagsService from "#services/flags.ts";
import type RadioService from "#services/radio.ts";
import type RatingsService from "#services/ratings.ts";
import type SkipsService from "#services/skips.ts";
import type { Rating } from "#utils/google.ts";

/**
 * The song that plays, its controls, and the last song that the radio skipped.
 * The form for a new radio is in its own tile.
 * The `Player` shows over the screen of this tile.
 */
export class NowPlaying extends Component {
  @service declare radio: RadioService;
  @service declare skips: SkipsService;
  @service declare flags: FlagsService;
  @service declare account: AccountService;
  @service declare ratings: RatingsService;

  /**
   * The last Like or Dislike click, for its error.
   */
  @tracked rating: Promise<void> | undefined;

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

  /**
   * The player box takes the shape of the video, so a vertical video is not a thin strip.
   */
  get screenStyle() {
    const id = this.radio.current;
    const aspect = id ? (getPromiseState(aspectOf(id)).resolved ?? WIDE) : WIDE;

    return trustHTML(`--screen-aspect: ${aspect}`);
  }

  get lastSkipped() {
    return this.skips.entries[0];
  }

  get noPlayer() {
    return this.radio.player ? undefined : "Start a radio first";
  }

  get noRating() {
    if (!this.account.configured) return "Google sign-in is not set up for this app yet";

    return this.radio.current ? undefined : "Start a radio first";
  }

  get current(): Rating | undefined {
    const id = this.radio.current;

    return id ? this.ratings.ratingOf(id) : undefined;
  }

  get liked() {
    return this.current === "like";
  }

  get disliked() {
    return this.current === "dislike";
  }

  get ratingError() {
    const error = this.rating ? getPromiseState(this.rating).error : undefined;

    return error ? (error.original as Error | undefined)?.message : undefined;
  }

  get flagged() {
    const id = this.radio.current;

    return id ? this.flags.has(id) : false;
  }

  toggleFlag = () => {
    const id = this.radio.current;

    if (id) this.flags.toggle(id);
  };

  toggleLike = () => {
    this.#rate(this.liked ? "none" : "like");
  };

  /**
   * As in YouTube Music, a dislike also skips the song.
   */
  toggleDislike = () => {
    this.#rate(this.disliked ? "none" : "dislike");
  };

  #rate(rating: Rating) {
    const id = this.radio.current;

    if (!id) return;

    this.rating = this.ratings.rate(id, rating).then(() => {
      if (rating === "dislike" && this.radio.current === id) this.radio.skip();
    });
  }

  <template>
    <div class="now" data-test-now-playing>
      {{#if this.radio.current}}
        {{! In the title bar of the tile, so it takes no room from the song. }}
        <ToggleButton
          class="ai-flag"
          @variant="bare"
          @pressed={{this.flagged}}
          @onClick={{this.toggleFlag}}
          @tooltip={{if this.flagged "Remove the suspected AI flag" "Flag as suspected AI"}}
          data-flagged={{if this.flagged "flagged"}}
          data-test-now-flag
        >
          {{#if this.flagged}}
            <FlaggedIcon aria-hidden="true" />
            Suspected AI
          {{else}}
            <FlagIcon aria-hidden="true" />
            AI?
          {{/if}}
        </ToggleButton>
      {{/if}}
      <div class="screen" style={{this.screenStyle}} data-test-screen>
        {{#unless this.radio.seed}}
          <p class="hint">Paste a song link in "Start a radio".</p>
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
        <div class="tags">
          {{#if this.artist}}
            <Badge data-test-listed>Zoundhub rating {{this.artist.rating}}</Badge>
          {{/if}}
        </div>
      </div>

      <Scrubber />

      <div class="controls" role="group" aria-label="Player controls">
        <Button
          @variant="bare"
          @tooltip="Dislike, and skip"
          @disabled={{this.noRating}}
          @onClick={{this.toggleDislike}}
          aria-label="Dislike"
          aria-pressed={{if this.disliked "true" "false"}}
          data-test-dislike-button
        >
          {{#if this.disliked}}
            <DislikedIcon aria-hidden="true" />
          {{else}}
            <DislikeIcon aria-hidden="true" />
          {{/if}}
        </Button>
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
        <Button
          @variant="bare"
          @tooltip="Like"
          @disabled={{this.noRating}}
          @onClick={{this.toggleLike}}
          aria-label="Like"
          aria-pressed={{if this.liked "true" "false"}}
          data-test-like-button
        >
          {{#if this.liked}}
            <LikedIcon aria-hidden="true" />
          {{else}}
            <LikeIcon aria-hidden="true" />
          {{/if}}
        </Button>
      </div>

      {{#if this.ratingError}}
        <p class="error" role="alert">{{this.ratingError}}</p>
      {{/if}}

      {{#if this.lastSkipped}}
        <p class="skipped" data-test-last-skipped>
          Last skipped:
          {{this.lastSkipped.song.title}}
          ({{this.lastSkipped.artist.name}}, rating
          {{this.lastSkipped.artist.rating}})
        </p>
      {{/if}}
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
        justify-self: center;
        aspect-ratio: var(--screen-aspect);
        /**
         * A vertical video gets narrower, not taller than this height.
         */
        inline-size: min(100%, calc(60dvh * var(--screen-aspect)));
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

      /**
       * No element between this and the tile is positioned, so `top: 0` is the top of the tile:
       * the right end of its title bar, which has no close button.
       */
      .ai-flag {
        position: absolute;
        top: 0.25rem;
        right: var(--padding-2);
        z-index: 2;
        min-block-size: 0;
        padding: 0 var(--padding-2);
        font-size: 0.8125rem;
        line-height: 1.5rem;
      }

      .ai-flag :global(svg) {
        inline-size: 1rem;
        block-size: 1rem;
      }

      .ai-flag[data-flagged] {
        background: color-mix(in oklab, var(--color-secondary) 20%, transparent);
        color: var(--color-secondary);
      }

      .tags {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
        gap: var(--gap-2);
      }

      .tags :global(svg) {
        inline-size: 1.125rem;
        block-size: 1.125rem;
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

      .error {
        margin: 0;
        color: var(--color-danger);
        text-align: center;
      }

      .skipped {
        margin: 0;
        font-size: 0.875rem;
        text-align: center;
      }
    </style>
  </template>
}
