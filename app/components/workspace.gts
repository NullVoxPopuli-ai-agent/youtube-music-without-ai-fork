import Component from "@glimmer/component";
import { cached } from "@glimmer/tracking";
import { service } from "@ember/service";

import { InlineConfirmButton } from "nvp.ui/inline-confirm-button";
import { Tile, TileTree } from "nvp.ui/tile-tree";

import { AlbumView, ArtistView } from "#components/browse-views.gts";
import { Home } from "#components/home.gts";
import { LibrarySection } from "#components/library-section.gts";
import { ListSettings } from "#components/list-settings.gts";
import { NowPlaying } from "#components/now-playing.gts";
import { PlayHistory } from "#components/play-history.gts";
import { SearchResults } from "#components/search-results.gts";
import { SkipHistory } from "#components/skip-history.gts";
import { Stats } from "#components/stats.gts";
import { UpNext } from "#components/up-next.gts";
import { OPTIONAL_TILES, type OptionalTile } from "#services/tiles.ts";
import { MediaQuery } from "#utils/media-query.ts";

import type { TOC } from "@ember/component/template-only";
import type BrowseService from "#services/browse.ts";
import type { AlbumPage, ArtistPage, BrowsePage } from "#services/browse.ts";
import type HistoryService from "#services/history.ts";
import type SkipsService from "#services/skips.ts";
import type TilesService from "#services/tiles.ts";

type Pane = "now-playing" | OptionalTile | BrowsePage;

const TITLES: Record<OptionalTile, string> = {
  search: "Search",
  home: "Home",
  "up-next": "Up next",
  playlists: "Playlists",
  liked: "Liked songs",
  artists: "Artists",
  history: "History",
  skipped: "Skipped songs",
  stats: "Stats",
  "block-list": "Settings",
};

/**
 * The tiles in the middle column. The others go in a column on the right.
 */
const MIDDLE: readonly OptionalTile[] = ["home", "up-next"];

type Layout =
  | number
  | {
      orientation: "horizontal" | "vertical";
      sizes: [number, number];
      first: Layout;
      second: Layout;
    };

/**
 * Tiles stacked from top to bottom, each with the same height.
 */
function column(indexes: number[]): Layout | undefined {
  let layout: Layout | undefined;

  for (let at = indexes.length - 1; at >= 0; at--) {
    const index = indexes[at] as number;
    const share = 100 / (indexes.length - at);

    layout = layout
      ? { orientation: "vertical", sizes: [share, 100 - share], first: index, second: layout }
      : index;
  }

  return layout;
}

/**
 * Now playing on the left, Home over Up next in the middle, and the other tiles on the right.
 * The numbers are indexes in the list of tiles.
 */
function defaultLayoutFor(panes: readonly Pane[]): Layout {
  const middle: number[] = [];
  const right: number[] = [];

  panes.forEach((pane, index) => {
    if (pane === "now-playing") return;

    (typeof pane === "string" && MIDDLE.includes(pane) ? middle : right).push(index);
  });

  const columns = [column([0]), column(middle), column(right)].filter(
    (layout): layout is Layout => layout !== undefined,
  );
  const widths = { 1: [100], 2: [40, 60], 3: [32, 38, 30] }[columns.length] ?? [100];

  let layout = columns[columns.length - 1] as Layout;
  let rest = widths[widths.length - 1] as number;

  for (let at = columns.length - 2; at >= 0; at--) {
    const width = widths[at] as number;
    const total = width + rest;

    layout = {
      orientation: "horizontal",
      sizes: [(width / total) * 100, (rest / total) * 100],
      first: columns[at] as Layout,
      second: layout,
    };
    rest = total;
  }

  return layout;
}

const PaneTile: TOC<{
  Args: {
    pane: Pane;
    skips: SkipsService;
    history: HistoryService;
    hide: (tile: Pane) => void;
  };
}> = <template>
  {{#let (pageOf @pane) as |page|}}
    {{#if page}}
      <Tile
        @title={{page.title}}
        @onClose={{fn @hide page}}
        @closeLabel="Close {{page.title}}"
        data-pane={{page.key}}
      >
        {{#let (artistOf page) (albumOf page) as |artist album|}}
          {{#if artist}}
            <ArtistView @page={{artist}} />
          {{else if album}}
            <AlbumView @page={{album}} />
          {{/if}}
        {{/let}}
      </Tile>
    {{else if (eq @pane "now-playing")}}
      {{! No title bar: the song is the title. A drag on the strip at the top moves the tile. }}
      <Tile @title="Now playing" @decorations={{false}} data-pane={{@pane}}>
        <NowPlaying />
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
    {{else if (eq @pane "history")}}
      {{#if @history.entries.length}}
        <Tile
          @title="History"
          @onClose={{fn @hide "history"}}
          @closeLabel="Hide history"
          data-pane={{@pane}}
        >
          <:default>
            <PlayHistory />
          </:default>
          <:footer>
            <InlineConfirmButton @onConfirm={{@history.clear}} @confirmLabel="Clear history">Clear
              history</InlineConfirmButton>
          </:footer>
        </Tile>
      {{else}}
        <Tile
          @title="History"
          @onClose={{fn @hide "history"}}
          @closeLabel="Hide history"
          data-pane={{@pane}}
        >
          <PlayHistory />
        </Tile>
      {{/if}}
    {{else}}
      <Tile
        @title={{titleOf @pane}}
        @onClose={{fn @hide @pane}}
        @closeLabel="Hide {{titleOf @pane}}"
        data-pane={{slotOf @pane}}
      >
        {{#if (eq @pane "search")}}
          <SearchResults />
        {{else if (eq @pane "home")}}
          <Home />
        {{else if (eq @pane "up-next")}}
          <UpNext />
        {{else if (eq @pane "playlists")}}
          <LibrarySection @section="playlists" />
        {{else if (eq @pane "liked")}}
          <LibrarySection @section="liked" />
        {{else if (eq @pane "artists")}}
          <LibrarySection @section="artists" />
        {{else if (eq @pane "stats")}}
          <Stats />
        {{else if (eq @pane "block-list")}}
          <ListSettings />
        {{/if}}
      </Tile>
    {{/if}}
  {{/let}}
</template>;

function slotOf(pane: Pane): string {
  return typeof pane === "string" ? pane : pane.kind;
}

function artistOf(page: BrowsePage): ArtistPage | undefined {
  return page.kind === "artist" ? page : undefined;
}

function albumOf(page: BrowsePage): AlbumPage | undefined {
  return page.kind === "album" ? page : undefined;
}

function pageOf(pane: Pane): BrowsePage | undefined {
  return typeof pane === "string" ? undefined : pane;
}

/**
 * The title bar text of a tile.
 */
function titleOf(pane: Pane): string {
  if (typeof pane !== "string") return pane.title;

  return pane === "now-playing" ? "Now playing" : TITLES[pane];
}

/**
 * The tiles of the app. On a wide screen, a drag on a title bar moves a tile,
 * and a drag on the line between two tiles resizes them.
 * The buttons in the header show and hide the tiles.
 */
export class Workspace extends Component<{ Element: HTMLDivElement }> {
  @service declare browse: BrowseService;
  @service declare history: HistoryService;
  @service declare skips: SkipsService;
  @service declare tiles: TilesService;

  wide = new MediaQuery(this, "(width >= 60rem)");

  @cached
  get panes(): Pane[] {
    const shown: Pane[] = OPTIONAL_TILES.filter((tile) => this.tiles.shows(tile));

    return (["now-playing"] as Pane[]).concat(shown, this.browse.pages);
  }

  /**
   * The layout of the first visit, from the tiles that show at that time. After that, the saved
   * layout counts, and a tile that opens splits the tile that last had the focus.
   */
  defaultLayout = defaultLayoutFor(this.panes);

  /**
   * On a phone, a search shows first, then the song that plays.
   */
  @cached
  get stack(): Pane[] {
    const { panes } = this;

    return panes.includes("search")
      ? (["search"] as Pane[]).concat(panes.filter((pane) => pane !== "search"))
      : panes;
  }

  hide = (tile: Pane) => {
    if (typeof tile !== "string") this.browse.close(tile);
    else if (tile !== "now-playing") this.tiles.hide(tile);
  };

  <template>
    {{#if this.wide.matches}}
      <TileTree
        @tiles={{this.panes}}
        @storageKey="radio-filter/layout-5"
        @defaultLayout={{this.defaultLayout}}
        ...attributes
        as |pane|
      >
        <PaneTile
          @pane={{pane}}
          @skips={{this.skips}}
          @history={{this.history}}
          @hide={{this.hide}}
        />
      </TileTree>
    {{else}}
      <div class="stack" ...attributes>
        {{#each this.stack as |pane|}}
          <div class="slot" data-slot={{slotOf pane}}>
            <PaneTile
              @pane={{pane}}
              @skips={{this.skips}}
              @history={{this.history}}
              @hide={{this.hide}}
            />
          </div>
        {{/each}}
      </div>
    {{/if}}

    <style scoped>
      .stack {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        align-content: start;
        gap: var(--gap-3);
        padding: var(--padding-3);
      }

      /**
       * Long lists scroll in their tile, so the tiles after them stay near.
       */
      .slot:is(
        [data-slot="up-next"],
        [data-slot="history"],
        [data-slot="liked"],
        [data-slot="playlists"],
        [data-slot="artists"]
      ) {
        display: flex;
        flex-direction: column;
        max-block-size: 28rem;
      }
    </style>
  </template>
}
