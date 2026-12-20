import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { FoundRow } from "#components/found-row.gts";
import { SongActions } from "#components/song-actions.gts";
import { SongRow } from "#components/song-row.gts";
import { uploadsOf } from "#utils/google.ts";

import type AccountService from "#services/account.ts";
import type LibraryService from "#services/library.ts";
import type RadioService from "#services/radio.ts";
import type { Found, Playlist } from "#utils/google.ts";

/**
 * A playlist of the account, in the shape of a search result.
 */
function foundOf(playlist: Playlist): Found {
  return {
    kind: "playlist",
    id: playlist.id,
    title: playlist.title,
    channel: `${playlist.count} songs`,
    channelId: "",
    thumbnail: undefined,
  };
}

/**
 * The Library tile: the playlists, liked songs and followed artists of the account.
 */
export class LibraryView extends Component {
  @service declare account: AccountService;
  @service declare library: LibraryService;
  @service declare radio: RadioService;

  get state() {
    const { loaded } = this.library;

    return loaded ? getPromiseState(loaded) : undefined;
  }

  get error() {
    const error = this.state?.error;

    return error
      ? ((error.original as Error | undefined)?.message ?? "The library did not load.")
      : undefined;
  }

  get noAccount() {
    return this.account.configured ? undefined : "Google sign-in is not set up for this app yet";
  }

  playList = (id: string) => this.radio.playList(id);
  playArtist = (found: Found) => this.radio.playList(uploadsOf(found.channelId));

  <template>
    <div class="library" data-test-library>
      {{#if this.state.isLoading}}
        <p class="note">Loading your library…</p>
      {{else if this.state.resolved}}
        <div class="bar">
          <Button @variant="bare" @onClick={{this.library.load}}>Reload</Button>
        </div>

        <section class="group" data-test-library-group="playlists">
          <h3>Playlists</h3>
          <ul class="list">
            {{#each this.state.resolved.playlists key="id" as |playlist|}}
              <li><FoundRow
                  @found={{foundOf playlist}}
                  @onPlay={{fn this.playList playlist.id}}
                /></li>
            {{else}}
              <li class="note">No playlists.</li>
            {{/each}}
          </ul>
        </section>

        <section class="group" data-test-library-group="liked">
          <h3>Liked songs</h3>
          <ul class="list">
            {{#each this.state.resolved.liked key="id" as |song|}}
              <li>
                <SongRow @id={{song.id}} as |skipped|>
                  <span class="controls">
                    <SongActions @id={{song.id}} @flag={{true}} />
                    {{#if skipped}}
                      <span class="play"></span>
                    {{else}}
                      <Button
                        class="play"
                        @variant="bare"
                        @onClick={{fn this.radio.start song.id}}
                      >Play</Button>
                    {{/if}}
                  </span>
                </SongRow>
              </li>
            {{else}}
              <li class="note">No liked songs.</li>
            {{/each}}
          </ul>
        </section>

        <section class="group" data-test-library-group="artists">
          <h3>Artists that you follow</h3>
          <ul class="list">
            {{#each this.state.resolved.artists key="id" as |artist|}}
              <li><FoundRow @found={{artist}} @onPlay={{fn this.playArtist artist}} /></li>
            {{else}}
              <li class="note">No artists.</li>
            {{/each}}
          </ul>
        </section>
      {{else}}
        {{#if this.error}}
          <p class="error" role="alert">{{this.error}}</p>
        {{/if}}
        <p class="note">Your playlists, liked songs and the artists that you follow on YouTube.</p>
        <Button
          @variant="primary"
          @disabled={{this.noAccount}}
          @onClick={{this.library.load}}
          data-test-load-library
        >
          Show my library
        </Button>
      {{/if}}
    </div>

    <style scoped>
      .library {
        display: grid;
        gap: var(--gap-2);
        justify-items: start;
      }

      .library > * {
        justify-self: stretch;
      }

      .library > :global(button) {
        justify-self: start;
      }

      .bar {
        display: flex;
        justify-content: end;
      }

      .group h3 {
        margin: 0 0 var(--gap-1);
        font-size: 0.875rem;
      }

      .list {
        margin: 0 calc(-1 * var(--padding-3));
        padding: 0;
        list-style: none;
      }

      .list > .note {
        padding-inline: var(--padding-3);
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
