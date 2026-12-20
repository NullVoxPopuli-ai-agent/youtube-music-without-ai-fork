import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { FoundRow } from "#components/found-row.gts";
import { SongActions } from "#components/song-actions.gts";
import { SongRow } from "#components/song-row.gts";
import { SEARCH_KINDS } from "#services/search.ts";
import { uploadsOf } from "#utils/google.ts";

import type BrowseService from "#services/browse.ts";
import type RadioService from "#services/radio.ts";
import type SearchService from "#services/search.ts";
import type { Found, SearchKind } from "#utils/google.ts";

const LABELS: Record<SearchKind, string> = { artist: "Artists", album: "Albums", track: "Songs" };

function labelOf(kind: SearchKind) {
  return LABELS[kind];
}

/**
 * The Search tile: what to look for, and the results by kind.
 */
export class SearchResults extends Component {
  @service declare search: SearchService;
  @service declare radio: RadioService;
  @service declare browse: BrowseService;

  get state() {
    const { results } = this.search;

    return results ? getPromiseState(results) : undefined;
  }

  get error() {
    const error = this.state?.error;

    return error
      ? ((error.original as Error | undefined)?.message ?? "The search did not work.")
      : undefined;
  }

  of = (kind: SearchKind): Found[] => {
    const results = this.state?.resolved;

    if (!results) return [];

    if (kind === "album") return results.albums;
    if (kind === "artist") return results.artists;

    return results.songs.filter((song) => /\s-\sTopic$/i.test(song.channel));
  };

  /**
   * The music videos: the songs that are not on a " - Topic" channel. Only with "Videos" checked.
   */
  get videos(): Found[] {
    const results = this.state?.resolved;

    if (!results || !this.search.includeVideos) return [];

    return results.songs.filter((song) => !/\s-\sTopic$/i.test(song.channel));
  }

  toggleVideos = (event: Event) => {
    this.search.setIncludeVideos((event.target as HTMLInputElement).checked);
  };

  submit = (event: SubmitEvent) => {
    event.preventDefault();

    const text = new FormData(event.target as HTMLFormElement).get("q");

    this.search.run(typeof text === "string" ? text : "");
  };

  get firstArtist() {
    return this.state?.resolved?.artists[0]?.title ?? "this artist";
  }

  get albumSongs(): readonly string[] {
    return this.state?.resolved?.albumSongs ?? [];
  }

  open = (found: Found) => {
    if (found.kind === "artist") {
      this.browse.openArtist(
        /\s-\sTopic$/i.test(found.channel)
          ? { name: found.title, topicId: found.channelId }
          : { name: found.title, channelId: found.channelId },
      );
    } else {
      this.browse.openAlbum({
        list: found.id,
        title: found.title,
        artist: { name: found.channel.replace(/\s+-\s+Topic$/i, ""), topicId: found.channelId },
      });
    }
  };

  play = (found: Found) => {
    if (found.kind === "track") this.radio.playNow(found.id);
    else if (found.kind === "artist" && found.seed) this.radio.start(found.seed);
    else if (found.kind === "artist") this.radio.playList(uploadsOf(found.channelId));
    else this.radio.playList(found.id);
  };

  <template>
    <div class="search" data-test-search>
      <form class="form" {{on "submit" this.submit}}>
        <fieldset class="kinds">
          <legend>Look for</legend>
          {{#each SEARCH_KINDS as |kind|}}
            <label>
              <input
                type="checkbox"
                checked={{this.search.kinds.has kind}}
                {{on "change" (fn this.search.toggleKind kind)}}
                data-test-kind={{kind}}
              />
              {{labelOf kind}}
            </label>
          {{/each}}
          <label>
            <input
              type="checkbox"
              checked={{this.search.includeVideos}}
              {{on "change" this.toggleVideos}}
              data-test-include-videos
            />
            Videos
          </label>
        </fieldset>
        <div class="row">
          <input
            name="q"
            type="search"
            aria-label="Search YouTube"
            value={{this.search.query}}
            autocomplete="off"
          />
          <Button type="submit" @variant="primary">Search</Button>
        </div>
        <p class="note">
          Songs and artists use 100 of the 10,000 YouTube quota units of the day, and albums 100
          more.
        </p>
      </form>

      {{#if this.state.isLoading}}
        <p class="note">Searching…</p>
      {{else if this.error}}
        <p class="error" role="alert">{{this.error}}</p>
      {{else if this.state.resolved}}
        {{#each this.search.searched as |kind|}}
          <section class="group" data-test-results={{kind}}>
            <h3>{{labelOf kind}}</h3>
            {{#let (this.of kind) as |found|}}
              {{#if found.length}}
                <ul class="list">
                  {{#each found key="id" as |item|}}
                    <li>
                      {{#if (eq item.kind "track")}}
                        <SongRow @id={{item.id}} as |skipped|>
                          <span class="controls">
                            {{#if skipped}}
                              <span class="play"></span>
                            {{else}}
                              <Button
                                class="play"
                                @variant="bare"
                                @onClick={{fn this.play item}}
                              >Play</Button>
                            {{/if}}
                            <SongActions @id={{item.id}} />
                          </span>
                        </SongRow>
                      {{else}}
                        <FoundRow
                          @found={{item}}
                          @onPlay={{fn this.play item}}
                          @onOpen={{fn this.open item}}
                        />
                      {{/if}}
                    </li>
                  {{/each}}
                </ul>
              {{else if (and (eq kind "track") this.albumSongs.length)}}
                {{! The songs of the albums fill in below. }}
              {{else}}
                <p class="note">No {{labelOf kind}} found.</p>
              {{/if}}
            {{/let}}
            {{#if (and (eq kind "track") this.albumSongs.length)}}
              <h4 class="from">More songs by {{this.firstArtist}}</h4>
              <ul class="list" data-test-album-songs>
                {{#each this.albumSongs key="@identity" as |id|}}
                  <li>
                    <SongRow @id={{id}} as |skipped|>
                      <span class="controls">
                        {{#if skipped}}
                          <span class="play"></span>
                        {{else}}
                          <Button
                            class="play"
                            @variant="bare"
                            @onClick={{fn this.radio.playNow id}}
                          >Play</Button>
                        {{/if}}
                        <SongActions @id={{id}} />
                      </span>
                    </SongRow>
                  </li>
                {{/each}}
              </ul>
            {{/if}}
          </section>
        {{/each}}
        {{#if this.search.includeVideos}}
          <section class="group" data-test-results="video">
            <h3>Videos</h3>
            {{#if this.videos.length}}
              <ul class="list">
                {{#each this.videos key="id" as |item|}}
                  <li>
                    <SongRow @id={{item.id}} as |skipped|>
                      <span class="controls">
                        {{#if skipped}}
                          <span class="play"></span>
                        {{else}}
                          <Button
                            class="play"
                            @variant="bare"
                            @onClick={{fn this.play item}}
                          >Play</Button>
                        {{/if}}
                        <SongActions @id={{item.id}} />
                      </span>
                    </SongRow>
                  </li>
                {{/each}}
              </ul>
            {{else}}
              <p class="note">No music videos found.</p>
            {{/if}}
          </section>
        {{/if}}
      {{else if this.search.query}}
        <p class="note">Check at least one box to search.</p>
      {{/if}}
    </div>

    <style scoped>
      .search,
      .form {
        display: grid;
        gap: var(--gap-2);
      }

      /**
       * A fieldset is as wide as its content by default, wider than a phone.
       */
      .kinds {
        min-inline-size: 0;
        display: flex;
        flex-wrap: wrap;
        gap: var(--gap-1) var(--gap-3);
        margin: 0;
        padding: 0;
        border: 0;
      }

      .kinds legend {
        float: left;
        margin-inline-end: var(--gap-2);
        font-weight: 600;
      }

      .kinds label {
        display: inline-flex;
        align-items: center;
        gap: var(--gap-1);
      }

      .row {
        display: flex;
        gap: var(--gap-2);
      }

      .row input {
        flex: 1;
        min-inline-size: 0;
      }

      .group h3 {
        margin: var(--gap-2) 0 var(--gap-1);
        font-size: 0.875rem;
      }

      /**
       * Out to the edges of the tile, as the Up next list.
       */
      .list {
        margin: 0 calc(-1 * var(--padding-3));
        padding: 0;
        list-style: none;
      }

      .from {
        margin: var(--gap-2) 0 var(--gap-1);
        font-size: 0.8125rem;
        font-weight: 600;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .controls {
        display: inline-flex;
        align-items: center;
        gap: var(--gap-1);
      }

      .controls .play {
        min-inline-size: 3.5rem;
      }

      .note {
        margin: 0;
        font-size: 0.875rem;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .error {
        margin: 0;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
