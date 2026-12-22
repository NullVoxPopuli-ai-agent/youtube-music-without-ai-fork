import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { FoundRow } from "#components/found-row.gts";
import { PlayableSong } from "#components/playable-song.gts";
import { SiteLink, SiteText } from "#components/site-link.gts";
import { artistOfChannel } from "#utils/browse-pages.ts";
import { messageOf } from "#utils/errors.ts";
import { uploadsOf } from "#utils/google.ts";

import type AccountService from "#services/account.ts";
import type BrowseService from "#services/browse.ts";
import type LibraryService from "#services/library.ts";
import type { LibrarySection as Section } from "#services/library.ts";
import type RadioService from "#services/radio.ts";
import type { Found, Playlist } from "#utils/google.ts";

const NAMES: Record<Section, string> = {
  playlists: "your playlists",
  liked: "your liked songs",
  artists: "the artists that you follow",
};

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
    thumbnail: playlist.thumbnail,
  };
}

/**
 * One tile of the library: playlists, liked songs, or followed artists.
 */
export class LibrarySection extends Component<{ Args: { section: Section } }> {
  @service declare account: AccountService;
  @service declare library: LibraryService;
  @service declare radio: RadioService;
  @service declare browse: BrowseService;

  /**
   * Playlists and songs are different lists, so each section reads its own promise.
   */
  get state() {
    const { section } = this.args;
    const { playlists, liked, artists } = this.library;

    if (section === "playlists") return playlists ? getPromiseState(playlists) : undefined;

    const promise = section === "liked" ? liked : artists;

    return promise ? getPromiseState(promise) : undefined;
  }

  get error() {
    return messageOf(this.state?.error, "YouTube did not answer.");
  }

  get name() {
    return NAMES[this.args.section];
  }

  get playlists(): Found[] {
    return ((this.library.playlists && getPromiseState(this.library.playlists).resolved) ?? []).map(
      foundOf,
    );
  }

  get found(): Found[] {
    const { section } = this.args;
    const promise = section === "liked" ? this.library.liked : this.library.artists;

    return (promise && getPromiseState(promise).resolved) ?? [];
  }

  playList = (id: string) => this.radio.playList(id);
  playArtist = (found: Found) => this.radio.playList(uploadsOf(found.channelId));
  openArtist = (found: Found) =>
    this.browse.openArtist(artistOfChannel(found.title, found.channel, found.channelId));

  <template>
    <div class="section" data-test-library={{@section}}>
      {{#if this.state.isLoading}}
        <p class="note">Loading {{this.name}}…</p>
      {{else if this.state.resolved}}
        <ul class="list">
          {{#if (eq @section "playlists")}}
            {{#each this.playlists key="id" as |playlist|}}
              <li><FoundRow @found={{playlist}} @onPlay={{fn this.playList playlist.id}} /></li>
            {{else}}
              <li class="note">No playlists.</li>
            {{/each}}
          {{else if (eq @section "liked")}}
            {{#each this.found key="id" as |song|}}
              <li>
                <PlayableSong @id={{song.id}} />
              </li>
            {{else}}
              <li class="note">No liked songs.</li>
            {{/each}}
          {{else}}
            {{#each this.found key="id" as |artist|}}
              <li>
                <FoundRow
                  @found={{artist}}
                  @onPlay={{fn this.playArtist artist}}
                  @onOpen={{fn this.openArtist artist}}
                />
              </li>
            {{else}}
              <li class="note">No artists.</li>
            {{/each}}
          {{/if}}
        </ul>
      {{else}}
        {{#if this.error}}
          <p class="error" role="alert"><SiteText @text={{this.error}} /></p>
        {{/if}}
        <p class="note">Sign in with <SiteLink @name="Google" /> to see {{this.name}}.</p>
        <Button
          @variant="primary"
          @disabled={{this.account.notConfigured}}
          @onClick={{fn this.library.signInAndLoad @section}}
          data-test-library-sign-in
        >Sign in</Button>
      {{/if}}
    </div>

    <style scoped>
      .section {
        display: grid;
        gap: var(--gap-2);
        justify-items: start;
      }

      .section > * {
        justify-self: stretch;
      }

      .section > :global(button) {
        justify-self: start;
      }

      /**
       * Out to the edges of the tile, as the Up next list.
       */
      .list {
        margin: 0 calc(-1 * var(--padding-3));
        padding: 0;
        list-style: none;
      }

      .list > .note {
        padding-inline: var(--padding-3);
      }

      .note {
        margin: 0;
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .error {
        margin: 0;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
