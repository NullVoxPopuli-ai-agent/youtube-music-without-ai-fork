import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { CoverArt } from "#components/cover-art.gts";
import { LoadingRows } from "#components/loading-rows.gts";
import { SiteLink, SiteText } from "#components/site-link.gts";
import { messageOf } from "#utils/errors.ts";

import type SearchService from "#services/search.ts";
import type { SimilarPage } from "#utils/browse-pages.ts";
import type { SimilarSong } from "#utils/listenbrainz.ts";

/**
 * The Similar songs tile. ListenBrainz names songs, not videos, so a click on a song
 * searches YouTube for it.
 */
export class SimilarSongs extends Component<{ Args: { page: SimilarPage } }> {
  @service declare search: SearchService;

  get songs() {
    const { songs } = this.args.page;

    return songs ? getPromiseState(songs) : undefined;
  }

  get error() {
    return this.songs?.error ? messageOf(this.songs.error, "ListenBrainz did not answer.") : "";
  }

  find = (song: SimilarSong) => this.search.run(`${song.artist} ${song.title}`);

  <template>
    <div class="view" data-test-similar={{@page.ref.id}}>
      {{#if @page.loaded}}
        {{#if this.songs.isLoading}}
          <LoadingRows @label="Loading…" />
        {{else if this.error}}
          <p class="error" role="alert"><SiteText @text={{this.error}} /></p>
        {{else if this.songs.resolved.length}}
          <p class="note">Songs that
            <SiteLink @name="ListenBrainz" />
            users play with this song. Click one to search for it.</p>
          <ul class="rows">
            {{#each this.songs.resolved key="id" as |song|}}
              <li>
                <button
                  type="button"
                  class="row"
                  {{on "click" (fn this.find song)}}
                  data-test-similar-song={{song.id}}
                >
                  <CoverArt class="art" @src={{song.cover}} />
                  <span class="title">{{song.title}}</span>
                  <span class="by">{{song.artist}}{{#if song.album}}
                      ·
                      {{song.album}}{{/if}}</span>
                </button>
              </li>
            {{/each}}
          </ul>
        {{else}}
          <p class="note" data-test-similar-none><SiteLink @name="ListenBrainz" />
            knows no similar songs for this song.</p>
        {{/if}}
      {{else}}
        <Button class="load" @onClick={{@page.load}} data-test-load-page>Load similar songs</Button>
      {{/if}}
    </div>

    <style scoped>
      .view {
        display: grid;
        gap: var(--gap-2);
      }

      p {
        margin: 0;
      }

      .rows {
        margin: 0 calc(-1 * var(--padding-3));
        padding: 0;
        list-style: none;
      }

      .row {
        display: grid;
        grid-template-columns: 2.5rem 1fr;
        column-gap: var(--gap-3);
        align-items: center;
        inline-size: 100%;
        padding: var(--padding-2) var(--padding-3);
        border: 0;
        background: none;
        font: inherit;
        color: inherit;
        text-align: start;
        cursor: pointer;
      }

      .row:hover {
        background: color-mix(in oklab, var(--color-text) 7%, transparent);
      }

      /**
       * The list reaches the edges of the tile, so the ring goes inside the row's edge.
       */
      .row:focus-visible {
        outline: none;
        box-shadow: var(--ring-shadow-inset);
      }

      /**
       * The cover spans the title and the artist lines.
       */
      .art {
        grid-row: span 2;
        inline-size: 2.5rem;
      }

      .title {
        font-weight: 600;
      }

      .by,
      .note {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .note :global(a) {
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
