import Component from "@glimmer/component";
import { service } from "@ember/service";

import { ToggleButton } from "nvp.ui/toggle-button";

import StatsIcon from "~icons/material-symbols/bar-chart";
import HistoryIcon from "~icons/material-symbols/history";
import LibraryIcon from "~icons/material-symbols/library-music-outline";
import SettingsIcon from "~icons/material-symbols/tune";

import type TilesService from "#services/tiles.ts";

/**
 * Header buttons that show and hide the tiles that the radio does not need.
 */
export class TileToggles extends Component {
  @service declare tiles: TilesService;

  <template>
    <span class="toggles" role="group" aria-label="Show tiles">
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "library"}}
        @tooltip="Library"
        @onClick={{fn this.tiles.toggle "library"}}
        aria-label="Library"
        data-test-toggle="library"
      >
        <LibraryIcon aria-hidden="true" />
      </ToggleButton>
      <ToggleButton
        @variant="bare"
        @pressed={{this.tiles.shows "skipped"}}
        @tooltip="Skipped songs"
        @onClick={{fn this.tiles.toggle "skipped"}}
        aria-label="Skipped songs"
        data-test-toggle="skipped"
      >
        <HistoryIcon aria-hidden="true" />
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
        gap: var(--gap-1);
      }

      .toggles :global(.nvp__button) {
        --button-padding-x: var(--padding-2);
      }

      .toggles :global(svg) {
        inline-size: 1.375rem;
        block-size: 1.375rem;
      }
    </style>
  </template>
}
