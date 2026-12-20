import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { Menu } from "nvp.ui/menu";
import { getPromiseState } from "reactiveweb/get-promise-state";

import MoreIcon from "~icons/material-symbols/more-vert";

import type AccountService from "#services/account.ts";
import type FlagsService from "#services/flags.ts";
import type PlaylistsService from "#services/playlists.ts";
import type RatingsService from "#services/ratings.ts";
import type { Rating } from "#utils/google.ts";

interface Signature {
  Args: {
    id: string;
  };
}

/**
 * The "more" menu of a song, as in YouTube Music.
 */
export class SongMenu extends Component<Signature> {
  @service declare account: AccountService;
  @service declare flags: FlagsService;
  @service declare playlists: PlaylistsService;
  @service declare ratings: RatingsService;

  @tracked action: Promise<unknown> | undefined;

  get rating() {
    return this.ratings.known(this.args.id);
  }

  get flagged() {
    return this.flags.has(this.args.id);
  }

  get error() {
    const error = this.action ? getPromiseState(this.action).error : undefined;

    return error ? (error.original as Error | undefined)?.message : undefined;
  }

  rate = (rating: Rating) => {
    this.action = this.ratings.rate(this.args.id, this.rating === rating ? "none" : rating);
  };

  toggleFlag = () => this.flags.toggle(this.args.id);

  addToPlaylist = () => {
    this.action = this.playlists.pick(this.args.id);
  };

  <template>
    <Menu @variant="bare" @placement="bottom-end" as |m|>
      {{! A plain button, so it has no arrow, as the menu button in YouTube Music. }}
      <Button
        @variant="bare"
        class="trigger"
        aria-label="More"
        data-test-song-menu={{@id}}
        {{m.trigger}}
      >
        <MoreIcon aria-hidden="true" />
      </Button>
      <m.Content as |items|>
        {{#if this.account.configured}}
          <items.Item @onSelect={{fn this.rate "like"}}>
            {{if (eq this.rating "like") "Remove thumbs up" "Thumbs up"}}
          </items.Item>
          <items.Item @onSelect={{fn this.rate "dislike"}}>
            {{if (eq this.rating "dislike") "Remove thumbs down" "Thumbs down"}}
          </items.Item>
        {{/if}}
        <items.Item @onSelect={{this.toggleFlag}}>
          {{if this.flagged "Remove the suspected AI flag" "Flag as suspected AI"}}
        </items.Item>
        <items.Separator />
        {{#if this.account.configured}}
          <items.Item @onSelect={{this.addToPlaylist}} data-test-add-to-playlist>
            Add to playlist…
          </items.Item>
        {{/if}}
        <items.Item disabled aria-disabled="true" title="YouTube's public API cannot do this">
          Save to library (not available)
        </items.Item>
        <items.LinkItem
          @href="https://music.youtube.com/watch?v={{@id}}"
          target="_blank"
          rel="noopener noreferrer"
        >Open in YouTube Music</items.LinkItem>
      </m.Content>
    </Menu>
    {{#if this.error}}
      <span class="error" role="alert">{{this.error}}</span>
    {{/if}}

    <style scoped>
      .trigger :global(svg) {
        inline-size: 1.25rem;
        block-size: 1.25rem;
      }

      .error {
        font-size: 0.75rem;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
