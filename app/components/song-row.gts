import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Badge } from "nvp.ui/badge";
import { getPromiseState } from "reactiveweb/get-promise-state";

import type RadioService from "#services/radio.ts";

interface Signature {
  Element: HTMLDivElement;
  Args: {
    id: string;
  };
  Blocks: {
    /**
     * Controls at the end of the row.
     */
    default: [blocked: boolean];
  };
}

/**
 * A song of the mix: its title, channel, and whether the radio skips it.
 */
export class SongRow extends Component<Signature> {
  @service declare radio: RadioService;

  get state() {
    return getPromiseState(this.radio.match(this.args.id));
  }

  get song() {
    return this.state.resolved?.song;
  }

  get artist() {
    return this.state.resolved?.artist;
  }

  get blocked() {
    return this.artist ? this.radio.blocklist.blocks(this.artist) : false;
  }

  get unplayable() {
    return this.radio.unplayable.has(this.args.id);
  }

  <template>
    <div
      class="row"
      data-test-song={{@id}}
      data-blocked={{if this.blocked "blocked"}}
      ...attributes
    >
      {{#if this.song.thumbnail}}
        <img class="thumb" src={{this.song.thumbnail}} alt="" loading="lazy" />
      {{else}}
        <span class="thumb"></span>
      {{/if}}

      <span class="text">
        {{#if this.state.isLoading}}
          <span class="title muted">Looking up…</span>
        {{else if this.song}}
          <span class="title">{{this.song.title}}</span>
          <span class="author">{{this.song.author}}</span>
        {{else}}
          <span class="title muted">Private or deleted video</span>
        {{/if}}
      </span>

      <span class="badges">
        {{#if this.blocked}}
          <Badge @variant="danger" data-test-blocked>
            Skip: Zoundhub rating
            {{this.artist.rating}}
          </Badge>
        {{else if this.artist}}
          <Badge data-test-listed>Zoundhub rating {{this.artist.rating}}</Badge>
        {{/if}}
        {{#if this.unplayable}}
          <Badge>Cannot play here</Badge>
        {{/if}}
      </span>

      {{yield this.blocked}}
    </div>

    <style scoped>
      .row {
        display: grid;
        grid-template-columns: 4rem minmax(0, 1fr) auto auto;
        align-items: center;
        gap: var(--gap-2);
        padding: var(--padding-1);
        border-radius: var(--radius);
      }

      .row[data-blocked] {
        opacity: 0.7;
      }

      .row[data-blocked] .title {
        text-decoration: line-through;
      }

      .thumb {
        display: block;
        inline-size: 4rem;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        border-radius: calc(var(--radius) / 2);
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
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .badges {
        display: flex;
        gap: var(--gap-1);
      }

      @media (width < 40rem) {
        .row {
          grid-template-columns: 3rem minmax(0, 1fr) auto;
        }

        .thumb {
          inline-size: 3rem;
        }

        .badges {
          grid-column: 2;
          grid-row: 2;
        }
      }
    </style>
  </template>
}
