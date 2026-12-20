import { tracked } from "@glimmer/tracking";
import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

import type AccountService from "#services/account.ts";
import type TilesService from "#services/tiles.ts";
import type { Found, SearchKind } from "#utils/google.ts";

const KINDS_KEY = "radio-filter/search-kinds";

export const SEARCH_KINDS: readonly SearchKind[] = ["artist", "album", "track"];

/**
 * Search on YouTube, with the Data API. Each search costs 100 quota units,
 * so a search runs only when the user asks, not when a checkbox changes.
 */
export default class SearchService extends Service {
  @service declare account: AccountService;
  @service declare tiles: TilesService;

  @tracked query = "";
  @tracked results: Promise<Found[]> | undefined;

  /**
   * What the next search looks for.
   */
  kinds = trackedSet<SearchKind>(readStored<SearchKind[]>(KINDS_KEY) ?? SEARCH_KINDS);

  /**
   * What the shown results looked for.
   */
  @tracked searched: readonly SearchKind[] = [];

  toggleKind = (kind: SearchKind) => {
    if (this.kinds.has(kind)) {
      this.kinds.delete(kind);
    } else {
      this.kinds.add(kind);
    }

    writeStored(KINDS_KEY, Array.from(this.kinds));
  };

  /**
   * Call it from a submit: without a sign-in, it opens Google's sign-in window first.
   */
  run = (query: string) => {
    const kinds = SEARCH_KINDS.filter((kind) => this.kinds.has(kind));

    this.query = query;
    this.tiles.show("search");

    if (!query.trim() || kinds.length === 0) {
      this.results = undefined;

      return;
    }

    this.searched = kinds;
    this.results = this.account
      .ensureSignedIn()
      .then(() => this.account.search(query.trim(), kinds));
  };
}
