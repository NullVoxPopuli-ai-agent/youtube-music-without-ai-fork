import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Badge } from "nvp.ui/badge";

import { ArtistLink } from "#components/artist-link.gts";
import { aiLabel } from "#utils/ammit.ts";
import { isSongVersion, type Song } from "#utils/youtube.ts";

import type FlagsService from "#services/flags.ts";
import type RadioService from "#services/radio.ts";
import type RatingsService from "#services/ratings.ts";

interface Signature {
  Element: HTMLDivElement;
  Args: {
    id: string;
    /**
     * What a list already knows about the song, for example from the history.
     */
    song?: Song;
  };
  Blocks: {
    /**
     * Controls at the end of the row.
     */
    default: [skipped: boolean];
    /**
     * Over the cover image, such as a play button.
     */
    cover: [skipped: boolean];
  };
}

/**
 * A song of the mix: its title, channel, and whether the radio skips it.
 */
export class SongRow extends Component<Signature> {
  @service declare radio: RadioService;
  @service declare flags: FlagsService;
  @service declare ratings: RatingsService;

  /**
   * The radio fills this from player events, search results and the library.
   * The row only reads it.
   */
  get song() {
    return this.radio.songs.get(this.args.id) ?? this.args.song;
  }

  get artist() {
    const { song } = this;

    return song ? this.radio.blocklist.find(song) : undefined;
  }

  get blocked() {
    return this.artist ? this.radio.blocklist.blocks(this.artist) : false;
  }

  get banned() {
    const { song } = this;

    return song ? this.radio.blocklist.bansTitleOf(song) : false;
  }

  get kids() {
    return this.radio.blocklist.banKids && this.radio.songs.isMadeForKids(this.args.id);
  }

  get disliked() {
    return this.ratings.known(this.args.id) === "dislike";
  }

  get flagged() {
    return this.flags.has(this.args.id);
  }

  get skipped() {
    return this.blocked || this.banned || this.kids || this.disliked;
  }

  /**
   * A music video, which "Songs only" passes over while song versions are left.
   */
  get video() {
    const { song } = this;

    return this.radio.songsOnly && song ? !isSongVersion(song) : false;
  }

  get hasBadges() {
    return this.skipped || this.artist || this.flagged || this.unplayable || this.video;
  }

  get unplayable() {
    return this.radio.unplayable.has(this.args.id);
  }

  <template>
    <div
      class="row"
      data-test-song={{@id}}
      data-blocked={{if this.skipped "blocked"}}
      data-video={{if this.video "video"}}
      data-flagged={{if this.flagged "flagged"}}
      ...attributes
    >
      <span class="cover">
        {{#if this.song.thumbnail}}
          <img class="thumb" src={{this.song.thumbnail}} alt="" loading="lazy" />
        {{else}}
          <span class="thumb"></span>
        {{/if}}
        {{yield this.skipped to="cover"}}
      </span>

      <span class="text">
        {{#if this.song}}
          <span class="title">{{this.song.title}}</span>
          <span class="author"><ArtistLink @song={{this.song}} /></span>
        {{else}}
          <span class="title muted">Looking up…</span>
        {{/if}}
      </span>

      {{#if this.hasBadges}}
        <span class="badges">
          {{#if this.blocked}}
            <Badge @variant="danger" data-test-blocked>
              Skip:
              {{aiLabel this.artist.confidence}}
            </Badge>
          {{else if this.banned}}
            <Badge @variant="danger" data-test-banned>Skip: nightcore</Badge>
          {{else if this.kids}}
            <Badge @variant="danger" data-test-kids>Skip: made for kids</Badge>
          {{else if this.disliked}}
            <Badge @variant="danger" data-test-disliked>Skip: you gave a thumbs down</Badge>
          {{else if this.artist}}
            <Badge data-test-listed>{{aiLabel this.artist.confidence}}</Badge>
          {{/if}}
          {{#if this.flagged}}
            <Badge @variant="secondary" data-test-flagged>Suspected AI</Badge>
          {{/if}}
          {{#if this.unplayable}}
            <Badge>Cannot play here</Badge>
          {{/if}}
          {{#if this.video}}
            <Badge data-test-video>Video</Badge>
          {{/if}}
        </span>
      {{/if}}

      {{yield this.skipped}}
    </div>

    <style scoped>
      .row {
        display: grid;
        grid-template-columns: 4rem minmax(0, 1fr) auto;
        align-items: center;
        gap: var(--gap-2);
        padding: var(--padding-1) var(--padding-3);
      }

      .row[data-blocked],
      .row[data-video] {
        opacity: 0.7;
      }

      /**
       * A flag is a note for the user, so the row stands out, but plays as usual.
       */
      .row[data-flagged] {
        background: color-mix(in oklab, var(--color-secondary) 14%, transparent);
        box-shadow: inset 3px 0 0 var(--color-secondary);
      }

      .row[data-blocked] .title {
        text-decoration: line-through;
      }

      .cover {
        position: relative;
        display: block;
      }

      .thumb {
        display: block;
        inline-size: 4rem;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        background: color-mix(in oklab, var(--color-page-background), var(--color-text) 10%);
      }

      .text {
        display: grid;
        min-inline-size: 0;
      }

      .title,
      .author {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .author,
      .muted {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .badges {
        display: flex;
        flex-wrap: wrap;
        gap: var(--gap-1);
      }

      /**
       * Under the title, so that the title keeps its width next to the buttons.
       */
      .badges {
        grid-column: 2;
        grid-row: 2;
      }

      @media (width < 40rem) {
        .row {
          grid-template-columns: 3rem minmax(0, 1fr) auto;
        }

        .thumb {
          inline-size: 3rem;
        }
      }
    </style>
  </template>
}
