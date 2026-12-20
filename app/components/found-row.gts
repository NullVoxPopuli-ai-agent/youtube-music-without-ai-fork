import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Badge } from "nvp.ui/badge";
import { Button } from "nvp.ui/button";

import { ArtistLink } from "#components/artist-link.gts";
import { aiLabel } from "#utils/zoundhub.ts";

import type BlocklistService from "#services/blocklist.ts";
import type { Found } from "#utils/google.ts";

const KIND_LABELS = { artist: "Artist", album: "Album", playlist: "Playlist", track: "Song" };

function kindLabel(kind: Found["kind"]) {
  return KIND_LABELS[kind];
}

interface Signature {
  Element: HTMLDivElement;
  Args: {
    found: Found;
    onPlay: () => void;
    /**
     * Opens the artist or the album in its tile.
     */
    onOpen?: () => void;
  };
}

/**
 * An artist, an album or a playlist, in search results and in the library.
 * Songs use `SongRow`, which has the song actions.
 */
export class FoundRow extends Component<Signature> {
  @service declare blocklist: BlocklistService;

  /**
   * An artist is on the list by the name of its channel, and an album by the channel of its artist.
   */
  /**
   * An artist is on the list by the name of its channel, and an album by the channel of its artist.
   */
  get listed() {
    const { found } = this.args;
    const name = found.kind === "artist" ? found.title : found.channel;

    return this.blocklist.find({ author: name, title: "" });
  }

  /**
   * An album list belongs to its artist's " - Topic" channel.
   */
  get artistOfAlbum() {
    const { found } = this.args;

    return { name: found.channel.replace(/\s+-\s+Topic$/i, ""), topicId: found.channelId };
  }

  get blocked() {
    return this.listed ? this.blocklist.blocks(this.listed) : false;
  }

  <template>
    <div class="row" data-kind={{@found.kind}} data-test-found={{@found.id}} ...attributes>
      {{#if @found.thumbnail}}
        <img class="thumb" src={{@found.thumbnail}} alt="" loading="lazy" />
      {{else}}
        <span class="thumb"></span>
      {{/if}}
      <span class="text">
        {{#if @onOpen}}
          <button
            type="button"
            class="title open"
            {{on "click" @onOpen}}
            data-test-open={{@found.id}}
          >
            {{@found.title}}
          </button>
        {{else}}
          <span class="title">{{@found.title}}</span>
        {{/if}}
        <span class="sub">
          {{kindLabel @found.kind}}
          {{#if (eq @found.kind "album")}}
            ·
            <ArtistLink @artist={{this.artistOfAlbum}} />
          {{else}}{{#unless (eq @found.kind "artist")}}
              ·
              {{@found.channel}}
            {{/unless}}{{/if}}
        </span>
      </span>
      {{#if this.blocked}}
        <Badge @variant="danger" class="badge" data-test-blocked>{{aiLabel
            this.listed.rating
          }}</Badge>
      {{else if this.listed}}
        <Badge class="badge">{{aiLabel this.listed.rating}}</Badge>
      {{/if}}
      <Button class="play" @variant="bare" @onClick={{@onPlay}}>Play</Button>
    </div>

    <style scoped>
      .row {
        display: grid;
        grid-template-columns: 4rem minmax(0, 1fr) auto;
        align-items: center;
        gap: 0 var(--gap-2);
        padding: var(--padding-1) var(--padding-3);
      }

      .thumb {
        grid-row: span 2;
        display: block;
        inline-size: 4rem;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        background: color-mix(in oklab, var(--color-page-background), var(--color-text) 10%);
      }

      .row[data-kind="artist"] .thumb {
        inline-size: 2.25rem;
        aspect-ratio: 1;
        border-radius: 50%;
        justify-self: center;
      }

      .text {
        display: grid;
        min-inline-size: 0;
      }

      .title,
      .sub {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      /**
       * A button that looks like a link: it opens the artist or the album in its tile.
       */
      .open {
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        text-decoration: underline;
        text-decoration-color: color-mix(in oklab, currentColor 35%, transparent);
        text-underline-offset: 0.15em;
        cursor: pointer;
      }

      .open:hover {
        text-decoration-color: currentColor;
      }

      .sub {
        font-size: 0.875rem;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .badge {
        grid-column: 2;
        grid-row: 2;
        justify-self: start;
      }

      .play {
        grid-column: 3;
        grid-row: 1 / span 2;
        min-inline-size: 3.5rem;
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
