import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { Menu } from "nvp.ui/menu";
import { ToggleButton } from "nvp.ui/toggle-button";

import { LIBRARY_TILES, type OptionalTile } from "#services/tiles.ts";
import StatsIcon from "~icons/material-symbols/bar-chart";
import CheckIcon from "~icons/material-symbols/check";
import HistoryIcon from "~icons/material-symbols/history";
import HomeIcon from "~icons/material-symbols/home-outline";
import LibraryIcon from "~icons/material-symbols/library-music-outline";
import SkippedIcon from "~icons/material-symbols/playlist-remove";
import QueueIcon from "~icons/material-symbols/queue-music";
import SettingsIcon from "~icons/material-symbols/tune";

import type LibraryService from "#services/library.ts";
import type { LibrarySection } from "#services/library.ts";
import type TilesService from "#services/tiles.ts";

const LIBRARY_NAMES: Record<string, string> = {
  playlists: "Playlists",
  liked: "Liked songs",
  artists: "Artists",
};

function libraryName(tile: OptionalTile) {
  return LIBRARY_NAMES[tile] ?? tile;
}

/**
 * Header buttons that show and hide the tiles. Now playing always shows.
 */
export class TileToggles extends Component {
  @service declare tiles: TilesService;
  @service declare library: LibraryService;

  /**
   * A library tile loads its list when it opens, so the click that opens it is the time to load.
   */
  toggleLibrary = (tile: OptionalTile) => {
    const opening = !this.tiles.shows(tile);

    this.tiles.toggle(tile);

    if (opening) this.library.load(tile as LibrarySection);
  };

  <template>
    <span class="toggles" role="group" aria-label="Show tiles">
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "home"}}
        @tooltip="Home"
        @onClick={{fn this.tiles.toggle "home"}}
        aria-label="Home"
        data-test-toggle="home"
      >
        <HomeIcon aria-hidden="true" />
      </ToggleButton>
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "up-next"}}
        @tooltip="Up next"
        @onClick={{fn this.tiles.toggle "up-next"}}
        aria-label="Up next"
        data-test-toggle="up-next"
      >
        <QueueIcon aria-hidden="true" />
      </ToggleButton>
      <Menu @variant="bare" @placement="bottom-end" as |m|>
        <Button
          @variant="bare"
          @tooltip="Library"
          aria-label="Library"
          data-test-toggle="library"
          {{m.trigger}}
        >
          <LibraryIcon aria-hidden="true" />
        </Button>
        <m.Content as |items|>
          {{#each LIBRARY_TILES as |tile|}}
            <items.Item
              @onSelect={{fn this.toggleLibrary tile}}
              role="menuitemcheckbox"
              aria-checked={{if (this.tiles.shows tile) "true" "false"}}
              data-test-toggle={{tile}}
            >
              <span class="check">
                {{#if (this.tiles.shows tile)}}
                  <CheckIcon aria-hidden="true" />
                {{/if}}
              </span>
              {{libraryName tile}}
            </items.Item>
          {{/each}}
        </m.Content>
      </Menu>
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "history"}}
        @tooltip="History"
        @onClick={{fn this.tiles.toggle "history"}}
        aria-label="History"
        data-test-toggle="history"
      >
        <HistoryIcon aria-hidden="true" />
      </ToggleButton>
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "skipped"}}
        @tooltip="Skipped songs"
        @onClick={{fn this.tiles.toggle "skipped"}}
        aria-label="Skipped songs"
        data-test-toggle="skipped"
      >
        <SkippedIcon aria-hidden="true" />
      </ToggleButton>
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "stats"}}
        @tooltip="Stats"
        @onClick={{fn this.tiles.toggle "stats"}}
        aria-label="Stats"
        data-test-toggle="stats"
      >
        <StatsIcon aria-hidden="true" />
      </ToggleButton>
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "block-list"}}
        @tooltip="Settings"
        @onClick={{fn this.tiles.toggle "block-list"}}
        aria-label="Settings"
        data-test-toggle="block-list"
      >
        <SettingsIcon aria-hidden="true" />
      </ToggleButton>
    </span>

    <style scoped>
      .toggles {
        display: inline-flex;
        flex-wrap: wrap;
        gap: var(--gap-1);
      }

      .toggles :global(.nvp__button) {
        --button-padding-x: var(--padding-2);
      }

      .toggles :global(svg) {
        inline-size: 1.375rem;
        block-size: 1.375rem;
      }

      .check {
        display: inline-flex;
        inline-size: 1.25rem;
      }

      .check :global(svg) {
        inline-size: 1rem;
        block-size: 1rem;
      }
    </style>
  </template>
}
