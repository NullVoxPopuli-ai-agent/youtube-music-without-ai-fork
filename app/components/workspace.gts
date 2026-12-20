import Component from "@glimmer/component";
import { cached } from "@glimmer/tracking";
import { service } from "@ember/service";

import { InlineConfirmButton } from "nvp.ui/inline-confirm-button";
import { Tile, TileTree } from "nvp.ui/tile-tree";

import { LibraryView } from "#components/library-view.gts";
import { ListSettings } from "#components/list-settings.gts";
import { NowPlaying } from "#components/now-playing.gts";
import { SearchResults } from "#components/search-results.gts";
import { SkipHistory } from "#components/skip-history.gts";
import { StartForm } from "#components/start-form.gts";
import { Stats } from "#components/stats.gts";
import { UpNext } from "#components/up-next.gts";
import { OPTIONAL_TILES, type OptionalTile } from "#services/tiles.ts";
import { MediaQuery } from "#utils/media-query.ts";

import type { TOC } from "@ember/component/template-only";
import type SkipsService from "#services/skips.ts";
import type TilesService from "#services/tiles.ts";

/**
 * The tiles that always show, first, because the saved layout knows each tile
 * by its index in the list. The optional tiles come after them, in `OPTIONAL_TILES` order.
 */
const ALWAYS = ["now-playing", "up-next", "start"] as const;

type Pane = (typeof ALWAYS)[number] | OptionalTile;

type Layout =
  | number
  | {
      orientation: "horizontal" | "vertical";
      sizes: [number, number];
      first: Layout;
      second: Layout;
    };

/**
 * Now playing on the left, Start a radio over Up next in the middle,
 * and the optional tiles stacked in a column on the right.
 * The numbers are indexes in the list of tiles: the optional tiles start at 3.
 */
function defaultLayoutFor(optional: number): Layout {
  const middle: Layout = { orientation: "vertical", sizes: [12, 88], first: 2, second: 1 };
  let right: Layout | undefined;

  for (let index = optional - 1; index >= 0; index--) {
    const tile = ALWAYS.length + index;

    right = right
      ? {
          orientation: "vertical",
          sizes: [100 / (optional - index), 100 - 100 / (optional - index)],
          first: tile,
          second: right,
        }
      : tile;
  }

  return {
    orientation: "horizontal",
    sizes: right ? [32, 68] : [40, 60],
    first: 0,
    second: right
      ? { orientation: "horizontal", sizes: [55, 45], first: middle, second: right }
      : middle,
  };
}

/**
 * On a narrow screen, the tiles stack in this order.
 */
const STACK: readonly Pane[] = [
  "search",
  "now-playing",
  "start",
  "up-next",
  "library",
  "skipped",
  "stats",
  "block-list",
];

const PaneTile: TOC<{
  Args: { pane: Pane; skips: SkipsService; hide: (tile: OptionalTile) => void };
}> = <template>
  {{#if (eq @pane "now-playing")}}
    {{! No title bar: the song is the title. A drag on the strip at the top moves the tile. }}
    <Tile @title="Now playing" @decorations={{false}} data-pane={{@pane}}>
      <NowPlaying />
    </Tile>
  {{else if (eq @pane "start")}}
    <Tile @title="Start a radio" data-pane={{@pane}}>
      <StartForm />
    </Tile>
  {{else if (eq @pane "up-next")}}
    <Tile @title="Up next" data-pane={{@pane}}>
      <UpNext />
    </Tile>
  {{else if (eq @pane "search")}}
    <Tile
      @title="Search"
      @onClose={{fn @hide "search"}}
      @closeLabel="Hide search"
      data-pane={{@pane}}
    >
      <SearchResults />
    </Tile>
  {{else if (eq @pane "library")}}
    <Tile
      @title="Library"
      @onClose={{fn @hide "library"}}
      @closeLabel="Hide library"
      data-pane={{@pane}}
    >
      <LibraryView />
    </Tile>
  {{else if (eq @pane "skipped")}}
    {{! A tile with a footer block always shows the footer, so an empty list gets a tile without one. }}
    {{#if @skips.entries.length}}
      <Tile
        @title="Skipped songs"
        @onClose={{fn @hide "skipped"}}
        @closeLabel="Hide skipped songs"
        data-pane={{@pane}}
      >
        <:default>
          <SkipHistory />
        </:default>
        <:footer>
          <InlineConfirmButton
            @onConfirm={{@skips.clear}}
            @confirmLabel="Clear, and the stats too"
          >Clear list</InlineConfirmButton>
        </:footer>
      </Tile>
    {{else}}
      <Tile
        @title="Skipped songs"
        @onClose={{fn @hide "skipped"}}
        @closeLabel="Hide skipped songs"
        data-pane={{@pane}}
      >
        <SkipHistory />
      </Tile>
    {{/if}}
  {{else if (eq @pane "stats")}}
    <Tile @title="Stats" @onClose={{fn @hide "stats"}} @closeLabel="Hide stats" data-pane={{@pane}}>
      <Stats />
    </Tile>
  {{else if (eq @pane "block-list")}}
    <Tile
      @title="Settings"
      @onClose={{fn @hide "block-list"}}
      @closeLabel="Hide settings"
      data-pane={{@pane}}
    >
      <ListSettings />
    </Tile>
  {{/if}}
</template>;

/**
 * The tiles of the app. On a wide screen, a drag on a title bar moves a tile,
 * and a drag on the line between two tiles resizes them.
 * The toggles in the header show and hide the optional tiles.
 */
export class Workspace extends Component<{ Element: HTMLDivElement }> {
  @service declare skips: SkipsService;
  @service declare tiles: TilesService;

  wide = new MediaQuery(this, "(width >= 60rem)");

  @cached
  get panes(): Pane[] {
    const shown: Pane[] = OPTIONAL_TILES.filter((tile) => this.tiles.shows(tile));

    return (ALWAYS as readonly Pane[]).concat(shown);
  }

  /**
   * Each set of shown tiles has its own saved layout. Without one, the optional tiles
   * get a column of their own, and not a part of the tile that last had the focus.
   */
  get layoutKey() {
    return `radio-filter/layout-3:${this.panes.slice(ALWAYS.length).join(",")}`;
  }

  @cached
  get defaultLayout() {
    return defaultLayoutFor(this.panes.length - ALWAYS.length);
  }

  @cached
  get stack(): Pane[] {
    return STACK.filter((pane) => this.panes.includes(pane));
  }

  <template>
    {{#if this.wide.matches}}
      {{! A new key is a new TileTree, so that it reads the saved layout of that key. }}
      {{#each (array this.layoutKey) as |storageKey|}}
        <TileTree
          @tiles={{this.panes}}
          @storageKey={{storageKey}}
          @defaultLayout={{this.defaultLayout}}
          ...attributes
          as |pane|
        >
          <PaneTile @pane={{pane}} @skips={{this.skips}} @hide={{this.tiles.hide}} />
        </TileTree>
      {{/each}}
    {{else}}
      <div class="stack" ...attributes>
        {{#each this.stack as |pane|}}
          <div class="slot" data-slot={{pane}}>
            <PaneTile @pane={{pane}} @skips={{this.skips}} @hide={{this.tiles.hide}} />
          </div>
        {{/each}}
      </div>
    {{/if}}

    <style scoped>
      .stack {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--gap-3);
        padding: var(--padding-3);
      }

      /**
       * A long mix scrolls in its tile, so the tiles after it stay near.
       */
      .slot[data-slot="up-next"] {
        display: flex;
        flex-direction: column;
        max-block-size: 28rem;
      }
    </style>
  </template>
}
