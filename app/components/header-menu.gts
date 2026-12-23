import Component from "@glimmer/component";
import { service } from "@ember/service";

import { colorScheme } from "ember-primitives/color-scheme";
import { Button } from "nvp.ui/button";
import { Menu } from "nvp.ui/menu";

import { LIBRARY_TILES, type OptionalTile } from "#services/tiles.ts";
import CheckIcon from "~icons/material-symbols/check";
import MoreIcon from "~icons/material-symbols/more-vert";

import type RouterService from "@ember/routing/router-service";
import type AccountService from "#services/account.ts";
import type LibraryService from "#services/library.ts";
import type { LibrarySection } from "#services/library.ts";
import type LocalDataService from "#services/local-data.ts";
import type RadioService from "#services/radio.ts";
import type TilesService from "#services/tiles.ts";

const TILES: { tile: OptionalTile; label: string }[] = [
  { tile: "home", label: "Home" },
  { tile: "up-next", label: "Up next" },
  { tile: "playlists", label: "Playlists" },
  { tile: "liked", label: "Liked songs" },
  { tile: "artists", label: "Artists" },
  { tile: "history", label: "History" },
  { tile: "skipped", label: "Skipped songs" },
  { tile: "stats", label: "Stats" },
  { tile: "block-list", label: "Settings" },
];

/**
 * The header buttons in one ⋮ menu, for when the header has no room for them.
 */
export class HeaderMenu extends Component {
  @service declare account: AccountService;
  @service declare tiles: TilesService;
  @service declare library: LibraryService;
  @service("local-data") declare localData: LocalDataService;
  @service declare radio: RadioService;
  @service declare router: RouterService;

  get privacyUrl() {
    return this.router.urlFor("privacy");
  }

  toggle = (tile: OptionalTile) => {
    const opening = !this.tiles.shows(tile);

    this.tiles.toggle(tile);

    /**
     * A library tile loads its list when it opens.
     */
    if (opening && LIBRARY_TILES.includes(tile)) this.library.load(tile as LibrarySection);
  };

  get dark() {
    return colorScheme.current === "dark";
  }

  /**
   * As the theme switch of nvp.ui does, which this item takes the place of on a narrow screen.
   */
  toggleTheme = () => colorScheme.update(this.dark ? "light" : "dark");

  toggleAutoplay = () => this.radio.setAutoplay(!this.radio.autoplay);
  toggleSongsOnly = () => this.radio.setSongsOnly(!this.radio.songsOnly);

  <template>
    <Menu @variant="bare" @placement="bottom-end" as |m|>
      <Button
        @variant="bare"
        @tooltip="Tiles and options"
        aria-label="Tiles and options"
        data-test-header-menu
        {{m.trigger}}
      >
        <MoreIcon class="more" aria-hidden="true" />
      </Button>
      <m.Content as |items|>
        <div class="group" role="presentation">Show</div>
        {{#each TILES as |entry|}}
          <items.Item
            @onSelect={{fn this.toggle entry.tile}}
            role="menuitemcheckbox"
            aria-checked={{if (this.tiles.shows entry.tile) "true" "false"}}
            data-test-menu-toggle={{entry.tile}}
          >
            <span class="check">{{#if (this.tiles.shows entry.tile)}}<CheckIcon
                  class="icon"
                  aria-hidden="true"
                />{{/if}}</span>
            {{entry.label}}
          </items.Item>
        {{/each}}
        <items.Separator />
        <items.Item
          @onSelect={{this.toggleAutoplay}}
          role="menuitemcheckbox"
          aria-checked={{if this.radio.autoplay "true" "false"}}
          data-test-menu-autoplay
        >
          <span class="check">{{#if this.radio.autoplay}}<CheckIcon
                class="icon"
                aria-hidden="true"
              />{{/if}}</span>
          Autoplay
        </items.Item>
        <items.Item
          @onSelect={{this.toggleSongsOnly}}
          role="menuitemcheckbox"
          aria-checked={{if this.radio.songsOnly "true" "false"}}
          data-test-menu-songs-only
        >
          <span class="check">{{#if this.radio.songsOnly}}<CheckIcon
                class="icon"
                aria-hidden="true"
              />{{/if}}</span>
          Songs only
        </items.Item>
        <div class="theme">
          <items.Separator />
          <items.Item
            @onSelect={{this.toggleTheme}}
            role="menuitemcheckbox"
            aria-checked={{if this.dark "true" "false"}}
            data-test-menu-theme
          >
            <span class="check">{{#if this.dark}}<CheckIcon
                  class="icon"
                  aria-hidden="true"
                />{{/if}}</span>
            Dark mode
          </items.Item>
        </div>
        {{#if this.account.signedIn}}
          <items.Separator />
          <items.Item @onSelect={{this.localData.askToSignOut}} data-test-menu-sign-out>
            <span class="check"></span>
            Sign out
          </items.Item>
        {{/if}}
        <items.Separator />
        <items.LinkItem
          @href={{this.privacyUrl}}
          target="_blank"
          rel="noopener"
          data-test-menu-privacy
        >
          <span class="check"></span>
          Privacy
        </items.LinkItem>
      </m.Content>
    </Menu>

    <style scoped>
      .more {
        inline-size: 1.375rem;
        block-size: 1.375rem;
      }

      .group {
        padding: var(--padding-1) var(--padding-3) 0;
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--color-muted-text);
      }

      /**
       * The theme switch is in the header, until the header has no room for it.
       */
      .theme {
        display: none;
      }

      @container (width < 45rem) {
        .theme {
          display: contents;
        }
      }

      .check {
        display: inline-flex;
        inline-size: 1.25rem;
      }

      .icon {
        inline-size: 1rem;
        block-size: 1rem;
      }
    </style>
  </template>
}
