import Component from "@glimmer/component";
import { cached } from "@glimmer/tracking";
import { service } from "@ember/service";

import { modifier } from "ember-modifier";
import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteLink, SiteText } from "#components/site-link.gts";
import { messageOf } from "#utils/errors.ts";
import { lineAt, linesOf, pickLyrics } from "#utils/lrclib.ts";

import type RadioService from "#services/radio.ts";
import type { LyricsPage } from "#utils/browse-pages.ts";

/**
 * Lyrics that are timed to a recording longer or shorter than this, in seconds,
 * are for another version, such as a music video with an intro.
 */
const SAME_LENGTH_SECONDS = 3;

function clock(seconds: number) {
  const whole = Math.round(seconds);

  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function scrollParentOf(element: HTMLElement): HTMLElement | undefined {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);

    if (overflowY === "auto" || overflowY === "scroll") return parent;
  }

  return undefined;
}

/**
 * Keeps the line that is sung in the middle of the tile. Only the tile scrolls, not the page.
 */
const follow = modifier((element: HTMLElement, [current]: [boolean]) => {
  if (!current) return;

  const box = scrollParentOf(element);

  if (!box) return;

  const line = element.getBoundingClientRect();
  const view = box.getBoundingClientRect();
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  box.scrollTo({
    top: box.scrollTop + line.top - view.top - (box.clientHeight - line.height) / 2,
    behavior: smooth ? "smooth" : "instant",
  });
});

/**
 * The Lyrics tile. Synced lyrics of the song that plays follow the song, and a click on
 * a line plays from there.
 */
export class SongLyrics extends Component<{ Args: { page: LyricsPage } }> {
  @service declare radio: RadioService;

  get versions() {
    const { versions } = this.args.page;

    return versions ? getPromiseState(versions) : undefined;
  }

  get error() {
    return this.versions?.error ? messageOf(this.versions.error, "LRCLIB did not answer.") : "";
  }

  get playing() {
    return this.radio.current === this.args.page.ref.id;
  }

  /**
   * The length of the video that plays, which picks the version of the lyrics.
   */
  get duration() {
    return this.playing && this.radio.duration > 0 ? this.radio.duration : undefined;
  }

  @cached
  get lyrics() {
    const versions = this.versions?.resolved;

    return versions ? pickLyrics(versions, this.duration) : undefined;
  }

  /**
   * Cached, because the time changes four times a second and the lines do not.
   */
  @cached
  get lines() {
    const synced = this.lyrics?.synced;

    return synced ? linesOf(synced) : undefined;
  }

  get current() {
    return this.playing && this.lines ? lineAt(this.lines, this.radio.time) : -1;
  }

  /**
   * The length of the lyrics' recording, when the video that plays has another length.
   */
  get otherLength() {
    const { lyrics, duration } = this;

    if (!lyrics?.synced || !duration) return undefined;

    return Math.abs(lyrics.duration - duration) > SAME_LENGTH_SECONDS
      ? clock(lyrics.duration)
      : undefined;
  }

  seek = (time: number) => this.radio.seek(time);

  <template>
    <div class="view" data-test-lyrics={{@page.ref.id}}>
      {{#if @page.loaded}}
        {{#if this.versions.isLoading}}
          <p class="note">Loading…</p>
        {{else if this.error}}
          <p class="error" role="alert"><SiteText @text={{this.error}} /></p>
        {{else if this.lyrics.instrumental}}
          <p class="note">This song has no lyrics: it is instrumental.</p>
        {{else if this.lines}}
          {{#if this.otherLength}}
            <p class="note" data-test-lyrics-other-length>
              These lyrics are timed to a recording of
              {{this.otherLength}}, so in this video they can be early or late.
            </p>
          {{/if}}
          <ol class="lines" data-test-lyrics-synced>
            {{#each this.lines as |line index|}}
              <li>
                {{#if this.playing}}
                  <button
                    type="button"
                    class="line"
                    aria-current={{if (eq index this.current) "true"}}
                    {{on "click" (fn this.seek line.time)}}
                    {{follow (eq index this.current)}}
                  >{{if line.text line.text "♪"}}</button>
                {{else}}
                  <span class="line">{{if line.text line.text "♪"}}</span>
                {{/if}}
              </li>
            {{/each}}
          </ol>
        {{else if this.lyrics.plain}}
          <p class="plain" data-test-lyrics-plain>{{this.lyrics.plain}}</p>
        {{else}}
          <p class="note" data-test-lyrics-none><SiteLink @name="LRCLIB" />
            has no lyrics for this song.</p>
        {{/if}}

        {{#if this.lyrics}}
          <p class="source">
            Lyrics from
            <SiteLink @name="LRCLIB" />:
            {{this.lyrics.artist}},
            {{this.lyrics.album}}
          </p>
        {{/if}}
      {{else}}
        <Button class="load" @onClick={{@page.load}} data-test-load-page>Load lyrics</Button>
      {{/if}}
    </div>

    <style scoped>
      .view {
        display: grid;
        gap: var(--gap-3);
      }

      p {
        margin: 0;
      }

      .lines {
        display: grid;
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .line {
        display: block;
        inline-size: 100%;
        padding: var(--padding-1) 0;
        border: 0;
        background: none;
        font: inherit;
        font-size: 1.125rem;
        line-height: 1.4;
        text-align: start;
        color: var(--color-muted-text);
        transition: color 150ms ease-in-out;
      }

      button.line {
        cursor: pointer;
      }

      button.line:hover,
      .line[aria-current="true"] {
        color: inherit;
      }

      .line[aria-current="true"] {
        font-weight: 600;
      }

      .plain {
        white-space: pre-line;
        line-height: 1.5;
      }

      .note,
      .source {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .source a {
        color: inherit;
      }

      .error {
        color: var(--color-danger-text);
      }

      .load {
        justify-self: start;
      }
    </style>
  </template>
}
