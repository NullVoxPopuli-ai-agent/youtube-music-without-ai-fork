import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import SearchIcon from "~icons/material-symbols/search";

import type SearchService from "#services/search.ts";
import type TilesService from "#services/tiles.ts";

/**
 * The search box in the header. A search opens the Search tile.
 */
export class HeaderSearch extends Component {
  @service declare search: SearchService;
  @service declare tiles: TilesService;

  /**
   * On the narrowest screens, the search box is this icon: it opens the Search tile,
   * scrolls to it, and puts the cursor in its search box.
   */
  openSearch = async () => {
    this.tiles.show("search");

    /**
     * The tile renders after this click, in the next frame.
     */
    await new Promise((resolve) => requestAnimationFrame(resolve));

    const tile = document.querySelector<HTMLElement>("[data-pane=search]");

    tile?.scrollIntoView({ block: "start", behavior: "smooth" });
    tile?.querySelector<HTMLInputElement>("input[type=search]")?.focus({ preventScroll: true });
  };

  submit = (event: SubmitEvent) => {
    event.preventDefault();

    const text = new FormData(event.target as HTMLFormElement).get("q");

    this.search.run(typeof text === "string" ? text : "");
  };

  <template>
    <Button
      class="search-icon"
      @variant="bare"
      @tooltip="Search"
      @onClick={{this.openSearch}}
      aria-label="Search"
      data-test-search-icon
    >
      <SearchIcon class="icon-big" aria-hidden="true" />
    </Button>
    <form class="search" role="search" {{on "submit" this.submit}} data-test-header-search>
      <SearchIcon class="icon" aria-hidden="true" />
      <input
        name="q"
        type="search"
        aria-label="Search YouTube"
        placeholder="Search"
        autocomplete="off"
        value={{this.search.query}}
      />
    </form>

    <style scoped>
      .search {
        position: relative;
        display: flex;
        align-items: center;
      }

      .icon {
        position: absolute;
        left: var(--padding-2);
        inline-size: 1.125rem;
        block-size: 1.125rem;
        pointer-events: none;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      input {
        inline-size: min(18rem, 24vw);
        padding-inline-start: 2rem;
      }

      .search-icon {
        display: none;
      }

      .icon-big {
        inline-size: 1.375rem;
        block-size: 1.375rem;
      }

      /**
       * The narrowest screens: the icon in place of the box.
       */
      @container (width < 36rem) {
        .search {
          display: none;
        }

        .search-icon {
          display: inline-flex;
        }
      }

      @media (width < 30rem) {
        .search {
          flex: 1 1 100%;
        }

        input {
          inline-size: 100%;
        }
      }
    </style>
  </template>
}
