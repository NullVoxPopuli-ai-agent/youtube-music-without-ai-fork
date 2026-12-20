import Component from "@glimmer/component";
import { service } from "@ember/service";

import { InlineConfirmButton } from "nvp.ui/inline-confirm-button";
import { Tile, TileTree } from "nvp.ui/tile-tree";

import { DislikeLog } from "#components/dislike-log.gts";
import { ListSettings } from "#components/list-settings.gts";
import { NowPlaying } from "#components/now-playing.gts";
import { StartForm } from "#components/start-form.gts";
import { Stats } from "#components/stats.gts";
import { UpNext } from "#components/up-next.gts";
import { MediaQuery } from "#utils/media-query.ts";

import type { TOC } from "@ember/component/template-only";
import type DislikesService from "#services/dislikes.ts";

/**
 * The saved layout knows each tile by its index in this list, so new tiles go at the end.
 */
const PANES = ["now-playing", "up-next", "skipped", "stats", "block-list", "start"] as const;

type Pane = (typeof PANES)[number];

/**
 * On a narrow screen, the tiles stack in this order.
 */
const STACK: readonly Pane[] = [
  "now-playing",
  "start",
  "up-next",
  "skipped",
  "stats",
  "block-list",
];

/**
 * Now playing on the left, Start a radio over Up next in the middle,
 * and Skipped songs, Stats and Block list stacked on the right.
 * The numbers are indexes in `PANES`.
 */
const defaultLayout = {
  orientation: "horizontal",
  sizes: [36, 64],
  first: 0,
  second: {
    orientation: "horizontal",
    sizes: [55, 45],
    first: { orientation: "vertical", sizes: [12, 88], first: 5, second: 1 },
    second: {
      orientation: "vertical",
      sizes: [45, 55],
      first: 2,
      second: { orientation: "vertical", sizes: [55, 45], first: 3, second: 4 },
    },
  },
} as const;

const PaneTile: TOC<{ Args: { pane: Pane; dislikes: DislikesService } }> = <template>
  {{#if (eq @pane "now-playing")}}
    <Tile @title="Now playing" data-pane={{@pane}}>
      <NowPlaying />
    </Tile>
  {{else if (eq @pane "up-next")}}
    <Tile @title="Up next" data-pane={{@pane}}>
      <UpNext />
    </Tile>
  {{else if (eq @pane "skipped")}}
    {{! A tile with a footer block always shows the footer, so an empty list gets a tile without one. }}
    {{#if @dislikes.entries.length}}
      <Tile @title="Skipped songs" data-pane={{@pane}}>
        <:default>
          <DislikeLog />
        </:default>
        <:footer>
          <InlineConfirmButton
            @onConfirm={{@dislikes.clear}}
            @confirmLabel="Clear, and the stats too"
          >Clear list</InlineConfirmButton>
        </:footer>
      </Tile>
    {{else}}
      <Tile @title="Skipped songs" data-pane={{@pane}}>
        <DislikeLog />
      </Tile>
    {{/if}}
  {{else if (eq @pane "stats")}}
    <Tile @title="Stats" data-pane={{@pane}}>
      <Stats />
    </Tile>
  {{else if (eq @pane "start")}}
    <Tile @title="Start a radio" data-pane={{@pane}}>
      <StartForm />
    </Tile>
  {{else if (eq @pane "block-list")}}
    <Tile @title="Block list" data-pane={{@pane}}>
      <ListSettings />
    </Tile>
  {{/if}}
</template>;

/**
 * The tiles of the app. On a wide screen, a drag on a title bar moves a tile,
 * and a drag on the line between two tiles resizes them.
 */
export class Workspace extends Component<{ Element: HTMLDivElement }> {
  @service declare dislikes: DislikesService;

  wide = new MediaQuery(this, "(width >= 60rem)");

  <template>
    {{#if this.wide.matches}}
      <TileTree
        @tiles={{PANES}}
        @storageKey="radio-filter/layout"
        @defaultLayout={{defaultLayout}}
        ...attributes
        as |pane|
      >
        <PaneTile @pane={{pane}} @dislikes={{this.dislikes}} />
      </TileTree>
    {{else}}
      <div class="stack" ...attributes>
        {{#each STACK as |pane|}}
          <div class="slot" data-slot={{pane}}>
            <PaneTile @pane={{pane}} @dislikes={{this.dislikes}} />
          </div>
        {{/each}}
      </div>
    {{/if}}

    <style scoped>
      .stack {
        display: grid;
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
