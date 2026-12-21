import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { Dialog } from "nvp.ui/dialog";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteText } from "#components/site-link.gts";
import { messageOf } from "#utils/errors.ts";

import type PlaylistsService from "#services/playlists.ts";

function errorOf(error: { original?: unknown } | undefined | null) {
  return messageOf(error, "Something went wrong.");
}

/**
 * The dialog of "Add to playlist". One for the whole app, opened by the song menus.
 */
export class PlaylistPicker extends Component {
  @service declare playlists: PlaylistsService;

  get open() {
    return this.playlists.pickingFor !== undefined;
  }

  get list() {
    const { list } = this.playlists;

    return list ? getPromiseState(list) : undefined;
  }

  get adding() {
    const { adding } = this.playlists;

    return adding ? getPromiseState(adding) : undefined;
  }

  <template>
    <Dialog @open={{this.open}} @onClose={{this.playlists.close}} as |d|>
      <d.Dialog @title="Add to playlist" closedby="any" data-test-playlist-picker>
        {{#if this.adding.resolved}}
          <p data-test-added>Added to {{this.adding.resolved.title}}.</p>
        {{else if this.list.isLoading}}
          <p>Loading your playlists…</p>
        {{else if this.list.error}}
          <p class="error" role="alert"><SiteText @text={{errorOf this.list.error}} /></p>
        {{else if this.list.resolved.length}}
          <ul class="playlists">
            {{#each this.list.resolved as |playlist|}}
              <li>
                <Button
                  @variant="bare"
                  @onClick={{fn this.playlists.add playlist}}
                  data-test-playlist={{playlist.id}}
                >
                  <span class="name">{{playlist.title}}</span>
                  <span class="count">{{playlist.count}} songs</span>
                </Button>
              </li>
            {{/each}}
          </ul>
        {{else}}
          <p>This account has no playlists.</p>
        {{/if}}
        {{#if this.adding.isLoading}}
          <p>Adding…</p>
        {{else if this.adding.error}}
          <p class="error" role="alert"><SiteText @text={{errorOf this.adding.error}} /></p>
        {{/if}}
      </d.Dialog>
    </Dialog>

    <style scoped>
      .playlists {
        display: grid;
        margin: 0;
        padding: 0;
        list-style: none;
        min-inline-size: min(20rem, 80vw);
      }

      .playlists :global(button) {
        display: flex;
        justify-content: space-between;
        gap: var(--gap-3);
        inline-size: 100%;
        text-align: start;
      }

      .count {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      p {
        margin: 0;
      }

      .error {
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
