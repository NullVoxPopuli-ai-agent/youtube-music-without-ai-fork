import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { PopularCard } from "#components/popular-card.gts";
import { SiteLink, SiteText } from "#components/site-link.gts";
import { SongCard } from "#components/song-card.gts";
import { StartForm } from "#components/start-form.gts";
import { messageOf } from "#utils/errors.ts";
import { songFromFound } from "#utils/google.ts";

import type AccountService from "#services/account.ts";
import type HistoryService from "#services/history.ts";
import type HomeService from "#services/home.ts";
import type LibraryService from "#services/library.ts";
import type MixesService from "#services/mixes.ts";
import type RadioService from "#services/radio.ts";
import type SearchService from "#services/search.ts";
import type { Found } from "#utils/google.ts";
import type { PopularSong } from "#utils/listenbrainz.ts";
import type { Song } from "#utils/youtube.ts";

const SHELF = 12;

function songsOf(promise: Promise<Found[]> | undefined): Song[] | undefined {
  const found = promise ? getPromiseState(promise).resolved : undefined;

  return found?.slice(0, SHELF).map(songFromFound);
}

/**
 * Where music starts: a song link, the songs that played before, and the charts.
 * A YouTube card starts a radio from its song. A ListenBrainz card searches YouTube for its song.
 */
export class Home extends Component {
  @service declare account: AccountService;
  @service declare history: HistoryService;
  @service declare home: HomeService;
  @service declare library: LibraryService;
  @service declare radio: RadioService;
  @service declare mixes: MixesService;
  @service declare search: SearchService;

  /**
   * The newest plays, one card for each song.
   */
  get playAgain(): Song[] {
    const seen = new Set<string>();
    const songs: Song[] = [];

    for (const entry of this.history.entries) {
      if (seen.has(entry.song.id)) continue;

      seen.add(entry.song.id);
      songs.push(entry.song);

      if (songs.length === SHELF) break;
    }

    return songs;
  }

  get discover() {
    const { discover } = this.home;

    return discover ? getPromiseState(discover) : undefined;
  }

  get discoverSongs() {
    return this.discover?.resolved?.songs.slice(0, SHELF);
  }

  get fromHistory() {
    return this.discover?.resolved?.from === "history";
  }

  get discoverError() {
    return this.discover?.error
      ? messageOf(this.discover.error, "ListenBrainz did not answer.")
      : "";
  }

  find = (song: PopularSong) => this.search.run(`${song.artist} ${song.title}`);

  get top() {
    return songsOf(this.home.top);
  }

  <template>
    <div class="home" data-test-home>
      <StartForm />

      {{#if this.mixes.entries.length}}
        <section class="shelf" aria-labelledby="your-mixes">
          <h3 id="your-mixes">Your mixes</h3>
          <ul class="mixes">
            {{#each this.mixes.entries key="list" as |mix|}}
              <li class="mix" data-test-mix={{mix.list}}>
                <Button @onClick={{fn this.radio.playList mix.list}}>{{mix.title}}</Button>
                <Button
                  @variant="bare"
                  @tooltip="Remove {{mix.title}}"
                  @onClick={{fn this.mixes.remove mix.list}}
                  aria-label="Remove {{mix.title}}"
                >×</Button>
              </li>
            {{/each}}
          </ul>
        </section>
      {{/if}}

      {{#if this.playAgain.length}}
        <section class="shelf" aria-labelledby="play-again">
          <h3 id="play-again">Play again</h3>
          <div class="cards">
            {{#each this.playAgain key="id" as |song|}}
              <SongCard @song={{song}} @onPlay={{this.radio.start}} />
            {{/each}}
          </div>
        </section>
      {{/if}}

      <section class="shelf" aria-labelledby="discover">
        <h3 id="discover">Discover</h3>
        {{#if this.discoverError}}
          <p class="note" role="alert"><SiteText @text={{this.discoverError}} /></p>
        {{else if this.discover.isLoading}}
          <p class="note">Finding songs like the ones you play…</p>
        {{else if this.discoverSongs}}
          {{#if this.fromHistory}}
            <p class="note" data-test-discover-from="history">Songs like the ones you play most,
              from
              <SiteLink @name="ListenBrainz" />. Click one to search for it.</p>
          {{else}}
            <p class="note" data-test-discover-from="week">The songs that
              <SiteLink @name="ListenBrainz" />
              users played most this week. Click one to search for it.</p>
          {{/if}}
          <div class="cards">
            {{#each this.discoverSongs as |song|}}
              <PopularCard @song={{song}} @onFind={{this.find}} />
            {{/each}}
          </div>
        {{/if}}
      </section>

      <section class="shelf" aria-labelledby="library">
        <h3 id="library">Your library</h3>
        <Button
          @disabled={{this.account.notConfigured}}
          @onClick={{fn this.library.open "liked"}}
          data-test-home-liked
        >Liked songs</Button>
      </section>

      <section class="shelf" aria-labelledby="top-music">
        <h3 id="top-music">Top music videos</h3>
        {{#if this.top}}
          <div class="cards">
            {{#each this.top key="id" as |song|}}
              <SongCard @song={{song}} @onPlay={{this.radio.start}} />
            {{/each}}
          </div>
        {{else}}
          <Button
            @disabled={{this.account.notConfigured}}
            @onClick={{this.home.signInAndLoadTop}}
            data-test-home-top
          >Show top music videos</Button>
        {{/if}}
      </section>
    </div>

    <style scoped>
      .home {
        display: grid;
        gap: var(--gap-4);
        min-inline-size: 0;
      }

      .shelf {
        display: grid;
        gap: var(--gap-2);
        justify-items: start;
        min-inline-size: 0;
      }

      .shelf > * {
        max-inline-size: 100%;
      }

      h3 {
        margin: 0;
        font-size: 1rem;
      }

      /**
       * A row that scrolls sideways, as the shelves of YouTube Music.
       */
      .cards {
        display: flex;
        gap: var(--gap-3);
        inline-size: 100%;
        overflow-x: auto;
        padding-block-end: var(--gap-1);
      }

      .mixes {
        display: flex;
        flex-wrap: wrap;
        gap: var(--gap-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .mix {
        display: inline-flex;
        align-items: center;
      }

      .note {
        margin: 0;
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .note :global(a) {
        color: inherit;
      }
    </style>
  </template>
}
