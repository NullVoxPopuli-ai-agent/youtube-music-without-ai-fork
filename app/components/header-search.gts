import Component from "@glimmer/component";
import { service } from "@ember/service";

import SearchIcon from "~icons/material-symbols/search";

import type SearchService from "#services/search.ts";

/**
 * The search box in the header. A search opens the Search tile.
 */
export class HeaderSearch extends Component {
  @service declare search: SearchService;

  submit = (event: SubmitEvent) => {
    event.preventDefault();

    const text = new FormData(event.target as HTMLFormElement).get("q");

    this.search.run(typeof text === "string" ? text : "");
  };

  <template>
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
