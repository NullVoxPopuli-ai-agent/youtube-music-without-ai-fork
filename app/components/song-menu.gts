import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { Menu } from "nvp.ui/menu";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteText } from "#components/site-link.gts";
import { messageOf } from "#utils/errors.ts";
import MoreIcon from "~icons/material-symbols/more-vert";
import ExternalIcon from "~icons/material-symbols/open-in-new";

import type AccountService from "#services/account.ts";
import type BrowseService from "#services/browse.ts";
import type FlagsService from "#services/flags.ts";
import type PlaylistsService from "#services/playlists.ts";
import type RadioService from "#services/radio.ts";
import type RatingsService from "#services/ratings.ts";
import type VersionsService from "#services/versions.ts";
import type { Rating } from "#utils/google.ts";

interface Signature {
  Args: {
    id: string;

    /**
     * Adds the Song and Video switch of the song that plays.
     * The Now playing tile hides its own switch when the tile is short.
     */
    versions?: boolean;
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
  @service declare radio: RadioService;
  @service declare browse: BrowseService;
  @service declare versions: VersionsService;

  @tracked action: Promise<unknown> | undefined;

  /**
   * The link that the last Copy put on the clipboard, for the "Copied" note.
   */
  @tracked copied: "music" | "youtube" | undefined;

  get rating() {
    return this.ratings.known(this.args.id);
  }

  get flagged() {
    return this.flags.has(this.args.id);
  }

  get error() {
    const { finding } = this.browse;
    const found = finding?.id === this.args.id ? getPromiseState(finding.promise).error : undefined;

    if (found) return messageOf(found);

    return messageOf(this.action ? getPromiseState(this.action).error : undefined);
  }

  rate = (rating: Rating) => {
    this.action = this.ratings.rate(this.args.id, this.rating === rating ? "none" : rating);
  };

  /**
   * The version to switch to. The switch searches for it, so it needs Google sign-in.
   */
  get otherVersion() {
    if (!this.args.versions || !this.account.configured) return undefined;

    const song = this.radio.songs.get(this.args.id);

    if (!song) return undefined;

    return this.versions.versionOf(song) === "song" ? "video" : "song";
  }

  toggleFlag = () => this.flags.toggle(this.args.id);

  /**
   * The share links, as the share buttons of YouTube Music and YouTube make them.
   */
  copy = (site: "music" | "youtube") => {
    const url =
      site === "music"
        ? `https://music.youtube.com/watch?v=${this.args.id}`
        : `https://youtu.be/${this.args.id}`;

    this.action = navigator.clipboard.writeText(url).then(() => this.#copied(site));
  };

  #copied(site: "music" | "youtube") {
    this.copied = site;
  }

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
        <items.Item @onSelect={{fn this.radio.playNow @id}} data-test-menu-play>Play</items.Item>
        <items.Item @onSelect={{fn this.radio.start @id}} data-test-start-radio>
          Start radio
        </items.Item>
        {{#if this.otherVersion}}
          <items.Item
            @onSelect={{fn this.radio.switchTo this.otherVersion}}
            data-test-menu-version={{this.otherVersion}}
          >
            {{if (eq this.otherVersion "video") "Switch to video" "Switch to song"}}
          </items.Item>
        {{/if}}
        <items.Separator />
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
          <items.Item @onSelect={{fn this.browse.goToAlbum @id}} data-test-go-to="album">
            Go to album
          </items.Item>
          <items.Item @onSelect={{fn this.browse.goToArtist @id}} data-test-go-to="artist">
            Go to artist
          </items.Item>
        {{/if}}
        <items.Item @onSelect={{fn this.browse.openCredits @id}} data-test-song-credits>
          Song credits
        </items.Item>
        <items.Item @onSelect={{fn this.browse.openLyrics @id}} data-test-lyrics-item>
          Lyrics
        </items.Item>
        <items.Separator />
        <div class="group" role="presentation">On YouTube Music</div>
        <items.LinkItem
          @href="https://music.youtube.com/watch?v={{@id}}"
          target="_blank"
          rel="noopener noreferrer"
        ><span class="external">Open song<ExternalIcon
              class="external-icon"
              aria-hidden="true"
            /></span></items.LinkItem>
        {{#if this.account.configured}}
          <items.Item
            @onSelect={{fn this.browse.openOnYouTubeMusic @id "album"}}
            data-test-music="album"
          ><span class="external">Go to album<ExternalIcon
                class="external-icon"
                aria-hidden="true"
              /></span></items.Item>
          <items.Item
            @onSelect={{fn this.browse.openOnYouTubeMusic @id "artist"}}
            data-test-music="artist"
          ><span class="external">Go to artist<ExternalIcon
                class="external-icon"
                aria-hidden="true"
              /></span></items.Item>
        {{/if}}
        <items.Item @onSelect={{fn this.copy "music"}} data-test-copy="music">
          <span class="external">Copy link<ExternalIcon
              class="external-icon"
              aria-hidden="true"
            /></span>
        </items.Item>
        <items.Separator />
        <div class="group" role="presentation">On YouTube</div>
        <items.LinkItem
          @href="https://www.youtube.com/watch?v={{@id}}"
          target="_blank"
          rel="noopener noreferrer"
        ><span class="external">Open video<ExternalIcon
              class="external-icon"
              aria-hidden="true"
            /></span></items.LinkItem>
        <items.Item @onSelect={{fn this.copy "youtube"}} data-test-copy="youtube">
          <span class="external">Copy link<ExternalIcon
              class="external-icon"
              aria-hidden="true"
            /></span>
        </items.Item>
      </m.Content>
    </Menu>
    {{#if this.error}}
      <span class="error" role="alert"><SiteText @text={{this.error}} /></span>
    {{else if this.copied}}
      <span class="note" role="status" data-test-copied>Link copied</span>
    {{/if}}

    <style scoped>
      .trigger :global(svg) {
        inline-size: 1.25rem;
        block-size: 1.25rem;
      }

      /**
       * The items that leave the app: the text, and the external link icon at the end.
       */
      .external {
        display: flex;
        flex: 1;
        align-items: center;
        justify-content: space-between;
        gap: var(--gap-3);
      }

      .external-icon {
        flex: none;
        inline-size: 0.875rem;
        block-size: 0.875rem;
        opacity: 0.7;
      }

      /**
       * The name of a group of menu items, such as "On YouTube Music".
       */
      .group {
        padding: var(--padding-1) var(--padding-3) 0;
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--color-muted-text);
      }

      .note {
        font-size: 0.75rem;
        color: var(--color-muted-text);
      }

      .error {
        font-size: 0.75rem;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
