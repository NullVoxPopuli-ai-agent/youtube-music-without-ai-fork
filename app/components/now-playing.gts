import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";
import { trustHTML } from "@ember/template";

import { Badge } from "nvp.ui/badge";
import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { ArtistLink } from "#components/artist-link.gts";
import { Scrubber } from "#components/scrubber.gts";
import { SiteText } from "#components/site-link.gts";
import { SongMenu } from "#components/song-menu.gts";
import { aiLabel } from "#utils/ammit.ts";
import { messageOf } from "#utils/errors.ts";
import { WIDE } from "#utils/youtube.ts";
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
import type VersionsService from "#services/versions.ts";
import type { Rating } from "#utils/google.ts";

const START_FIRST = "Start a radio first";

/**
 * The song that plays, and its controls. The last skipped song is in the header.
 * The form for a new radio is in its own tile.
 * The `Player` shows over the screen of this tile.
 */
export class NowPlaying extends Component {
  @service declare radio: RadioService;
  @service declare skips: SkipsService;
  @service declare account: AccountService;
  @service declare ratings: RatingsService;
  @service declare flags: FlagsService;
  @service declare versions: VersionsService;

  get flagged() {
    const id = this.radio.current;

    return id ? this.flags.has(id) : false;
  }

  /**
   * Song is the audio-only upload, Video is the music video, as in YouTube Music.
   */
  get version() {
    return this.song ? this.versions.versionOf(this.song) : undefined;
  }

  get noVersions() {
    return this.account.notConfigured ?? (this.song ? undefined : "Looking up the song…");
  }

  get switching() {
    const { switching } = this.radio;

    return switching ? getPromiseState(switching) : undefined;
  }

  /**
   * The version that a click searches for. Its button shimmers until the search ends.
   */
  get finding() {
    if (!this.switching?.isLoading) return undefined;

    return this.version === "song" ? "video" : "song";
  }

  get switchError() {
    return messageOf(this.switching?.error);
  }

  /**
   * The last Like or Dislike click, for its error.
   */
  @tracked rating: Promise<void> | undefined;

  get song() {
    const id = this.radio.current;

    return id ? this.radio.songs.get(id) : undefined;
  }

  get artist() {
    const id = this.radio.current;

    return id ? this.radio.artistOf(id) : undefined;
  }

  /**
   * The player box takes the shape of the video, so a vertical video is not a thin strip.
   */
  get screenStyle() {
    const id = this.radio.current;
    /**
     * With no song, the box is a square that says so.
     */
    const aspect = id ? (this.radio.songs.aspectOf(id) ?? WIDE) : 1;

    return trustHTML(`--screen-aspect: ${aspect}`);
  }

  get noPlayer() {
    return this.radio.player ? undefined : START_FIRST;
  }

  get noSong() {
    return this.radio.current ? undefined : START_FIRST;
  }

  get noRating() {
    return this.account.notConfigured ?? this.noSong;
  }

  get current(): Rating | undefined {
    const id = this.radio.current;

    return id ? this.ratings.known(id) : undefined;
  }

  get liked() {
    return this.current === "like";
  }

  get disliked() {
    return this.current === "dislike";
  }

  get ratingError() {
    return messageOf(this.rating ? getPromiseState(this.rating).error : undefined);
  }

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
      {{! Shown before the lookup too, so that the video does not move down when it ends. }}
      {{#if this.radio.current}}
        <div class="switch">
          <div class="versions" role="group" aria-label="Song or video">
            <Button
              @variant="bare"
              @disabled={{this.noVersions}}
              @onClick={{fn this.radio.switchTo "song"}}
              aria-pressed={{if (eq this.version "song") "true" "false"}}
              class={{if (eq this.finding "song") "shimmer"}}
              data-test-version="song"
            >Song</Button>
            <Button
              @variant="bare"
              @disabled={{this.noVersions}}
              @onClick={{fn this.radio.switchTo "video"}}
              aria-pressed={{if (eq this.version "video") "true" "false"}}
              class={{if (eq this.finding "video") "shimmer"}}
              data-test-version="video"
            >Video</Button>
          </div>
          {{#if this.switching.isLoading}}
            <p class="muted small finding shimmer" role="status">Finding the other version…</p>
          {{else if this.switchError}}
            <p class="error small" role="alert"><SiteText @text={{this.switchError}} /></p>
          {{/if}}
        </div>
      {{/if}}

      <div class="screen" style={{this.screenStyle}} data-test-screen>
        {{#unless this.radio.current}}
          <p class="empty" data-test-nothing-playing>
            <strong>Nothing is playing</strong>
            <span>Paste a song link in "Start a radio".</span>
          </p>
        {{/unless}}
      </div>

      <div class="song">
        {{#if this.song}}
          <p class="title" data-test-now-title>{{this.song.title}}</p>
          <p class="author"><ArtistLink @song={{this.song}} /></p>
        {{else if this.radio.current}}
          <p class="title muted">Looking up…</p>
        {{/if}}
        <div class="tags">
          {{#if this.artist}}
            <Badge data-test-listed>{{aiLabel this.artist.confidence}}</Badge>
          {{/if}}
          {{#if this.flagged}}
            <Badge @variant="secondary" data-test-now-flagged>Suspected AI</Badge>
          {{/if}}
        </div>
      </div>

      <Scrubber />

      {{! The five buttons in the middle, and the ⋮ menu at the far right. }}
      <div class="controls" role="group" aria-label="Player controls">
        <span></span>
        <span class="center">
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
        </span>
        <span class="end">
          {{#if this.radio.current}}
            <SongMenu @id={{this.radio.current}} @versions={{true}} />
          {{/if}}
        </span>
      </div>

      {{#if this.ratingError}}
        <p class="error" role="alert"><SiteText @text={{this.ratingError}} /></p>
      {{/if}}

    </div>

    <style scoped>
      .now {
        /**
         * The room in the tile besides the video: the Song and Video switch above it, and the title,
         * the artist, the time bar and the buttons under it.
         */
        --below-screen: 17rem;

        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--gap-3);
        align-content: start;
      }

      /**
       * In a tile, the video fits the tile, in width and in height, with room for what is under it.
       * The player is outside the tile, over this box, so a box that is too large covers other tiles.
       */
      .now {
        block-size: 100%;
        container: now-playing / size;
      }

      .now > .screen {
        inline-size: min(
          100cqi,
          calc(max(4rem, 100cqb - var(--below-screen)) * var(--screen-aspect))
        );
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
        /**
         * The YouTube IFrame API requires a player of at least 200px by 200px. A wide video gets bars above and below.
         */
        min-inline-size: 200px;
        min-block-size: 200px;
        border-radius: var(--radius);
        background: color-mix(in oklab, var(--color-page-background), var(--color-text) 10%);
      }

      .empty {
        display: grid;
        gap: var(--gap-1);
        margin: 0;
        padding: var(--padding-3);
        text-align: center;
      }

      .empty span {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .switch {
        display: grid;
        justify-items: center;
        gap: var(--gap-1);
        text-align: center;
      }

      .switch p {
        margin: 0;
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
      .muted {
        color: var(--color-muted-text);
      }

      /**
       * Two halves of one pill, as the Song and Video switch of YouTube Music.
       */
      .versions {
        display: inline-flex;
        padding: 2px;
        border-radius: var(--radius);
        background: color-mix(in oklab, var(--color-text) 10%, transparent);
      }

      .versions :global(.nvp__button) {
        --button-padding-x: var(--padding-3);
        border-radius: var(--radius);
        font-size: 0.875rem;
      }

      .versions :global(.nvp__button[aria-pressed="true"]) {
        background: color-mix(in oklab, var(--color-text) 18%, transparent);
        font-weight: 600;
      }

      .finding {
        padding-inline: var(--padding-2);
        border-radius: var(--radius);
      }

      .small {
        font-size: 0.8125rem;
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
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
      }

      .center {
        display: flex;
        align-items: center;
        gap: var(--gap-3);
      }

      .end {
        justify-self: end;
      }

      /**
       * Six buttons fit on a phone with less space around them.
       */
      @media (width < 30rem) {
        .center {
          gap: 0;
        }

        .controls :global(.nvp__button) {
          --button-padding-x: var(--padding-2);
        }
      }

      /**
       * Large icons for the controls, and not for the items of the open ⋮ menu, which renders here too.
       */
      .center :global(svg),
      .end :global(.nvp__button svg) {
        inline-size: 2rem;
        block-size: 2rem;
      }

      .controls .play {
        border-radius: 50%;
        padding: var(--padding-2);
      }

      .error {
        margin: 0;
        color: var(--color-danger-text);
        text-align: center;
      }

      /**
       * A short tile: the title and the artist on one line, and the Song and Video switch
       * only in the ⋮ menu. Its messages stay, under the buttons. The video keeps its 200px minimum.
       */
      @container now-playing (height < 30rem) {
        .screen {
          --below-screen: 8.5rem;
        }

        .switch {
          order: 1;
        }

        .versions {
          display: none;
        }

        .song {
          display: flex;
          justify-content: center;
          align-items: baseline;
          gap: var(--gap-2);
        }

        .title {
          font-size: 1rem;
        }

        .author {
          flex: none;
          max-inline-size: 40%;
        }

        .author::before {
          content: "· ";
        }

        .tags {
          flex: none;
        }
      }
    </style>
  </template>
}
