import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteLink, SiteText } from "#components/site-link.gts";
import { mergeCredits } from "#utils/credits.ts";
import { messageOf } from "#utils/errors.ts";

import type { CreditsPage } from "#services/browse.ts";
import type RadioService from "#services/radio.ts";

function errorOf(error: { original?: unknown } | null | undefined, fallback: string) {
  return messageOf(error, fallback);
}

function join(items: readonly string[]) {
  return items.join(", ");
}

/**
 * The Song credits tile: who played, wrote, and produced the song, from YouTube and MusicBrainz.
 */
export class SongCredits extends Component<{ Args: { page: CreditsPage } }> {
  @service declare radio: RadioService;

  get youtube() {
    const { youtube } = this.args.page;

    return youtube ? getPromiseState(youtube) : undefined;
  }

  get musicBrainz() {
    const { musicBrainz } = this.args.page;

    return musicBrainz ? getPromiseState(musicBrainz) : undefined;
  }

  get song() {
    return this.radio.songs.get(this.args.page.ref.id);
  }

  get title() {
    return this.youtube?.resolved?.title ?? this.song?.title ?? this.args.page.ref.title;
  }

  get artists() {
    const artists = this.youtube?.resolved?.artists;

    return artists?.length ? join(artists) : this.song?.author;
  }

  get album() {
    return this.youtube?.resolved?.album;
  }

  /**
   * YouTube's date is the release of this version. MusicBrainz knows the first release.
   */
  get released() {
    return this.youtube?.resolved?.released ?? this.musicBrainz?.resolved?.firstReleased;
  }

  get phonographic() {
    return this.youtube?.resolved?.phonographic;
  }

  get isrcs() {
    const isrcs = this.musicBrainz?.resolved?.isrcs;

    return isrcs?.length ? join(isrcs) : undefined;
  }

  get hasDetails() {
    return Boolean(this.album || this.released || this.phonographic || this.isrcs);
  }

  /**
   * YouTube's credits first, in YouTube's order. MusicBrainz adds the people and roles that
   * YouTube does not list.
   */
  get credits() {
    return mergeCredits(
      this.youtube?.resolved?.credits ?? [],
      this.musicBrainz?.resolved?.credits ?? [],
    );
  }

  get loading() {
    return Boolean(this.youtube?.isLoading || this.musicBrainz?.isLoading);
  }

  <template>
    <div class="view" data-test-credits={{@page.ref.id}}>
      <div>
        <h3>{{this.title}}</h3>
        {{#if this.artists}}
          <p class="by">{{this.artists}}</p>
        {{/if}}
      </div>

      {{#if @page.loaded}}
        {{#if this.hasDetails}}
          <dl class="details">
            {{#if this.album}}
              <dt>Album</dt>
              <dd>{{this.album}}</dd>
            {{/if}}
            {{#if this.released}}
              <dt>Released</dt>
              <dd data-test-credits-released>{{this.released}}</dd>
            {{/if}}
            {{#if this.phonographic}}
              <dt>Recording</dt>
              <dd>{{this.phonographic}}</dd>
            {{/if}}
            {{#if this.isrcs}}
              <dt>ISRC</dt>
              <dd>{{this.isrcs}}</dd>
            {{/if}}
          </dl>
        {{/if}}

        <section>
          <h4>Credits</h4>
          {{#if this.credits.length}}
            <ul class="credits">
              {{#each this.credits as |credit|}}
                <li data-test-credit>
                  <span class="name">{{credit.name}}</span>
                  <span class="roles">{{join credit.roles}}</span>
                </li>
              {{/each}}
            </ul>
          {{else if this.loading}}
            <p class="note">Loading…</p>
          {{else}}
            <p class="note">No credits were found for this song.</p>
          {{/if}}
        </section>

        <section class="sources">
          <h4>Sources</h4>
          <p>
            <SiteLink @name="YouTube" />:
            {{#if this.youtube.isLoading}}
              <span class="note">loading…</span>
            {{else if this.youtube.error}}
              <span class="error" role="alert"><SiteText
                  @text={{errorOf this.youtube.error "YouTube did not answer."}}
                /></span>
            {{else if this.youtube.resolved}}
              the song's description
            {{else}}
              <span class="note">no credits in the song's description</span>
            {{/if}}
          </p>
          <p>
            <SiteLink @name="MusicBrainz" />:
            {{#if this.musicBrainz.isLoading}}
              <span class="note">loading…</span>
            {{else if this.musicBrainz.error}}
              <span class="error" role="alert"><SiteText
                  @text={{errorOf this.musicBrainz.error "MusicBrainz did not answer."}}
                /></span>
            {{else if this.musicBrainz.resolved}}
              <a
                href={{this.musicBrainz.resolved.url}}
                target="_blank"
                rel="noopener noreferrer"
              >{{this.musicBrainz.resolved.title}}</a>
            {{else}}
              <span class="note">no match for this song</span>
            {{/if}}
          </p>
        </section>
      {{else}}
        <Button class="load" @onClick={{@page.load}} data-test-load-page>Load credits</Button>
      {{/if}}
    </div>

    <style scoped>
      .view,
      section {
        display: grid;
        gap: var(--gap-2);
      }

      .view {
        gap: var(--gap-4);
      }

      h3,
      h4,
      p {
        margin: 0;
      }

      h4 {
        font-size: 0.875rem;
      }

      .by,
      .roles,
      .note {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .details {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: var(--gap-1) var(--gap-3);
        margin: 0;
        font-size: 0.875rem;
      }

      dt {
        color: var(--color-muted-text);
      }

      dd {
        margin: 0;
      }

      .credits {
        display: grid;
        gap: var(--gap-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .credits li {
        display: grid;
      }

      .sources p {
        font-size: 0.875rem;
      }

      .sources a {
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
