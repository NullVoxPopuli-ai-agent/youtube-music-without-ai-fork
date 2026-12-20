import Route from "@ember/routing/route";
import { service } from "@ember/service";

import { setupTabster } from "ember-primitives/tabster";

import { PARAMS } from "#utils/params.ts";

import type BlocklistService from "#services/blocklist.ts";

/**
 * Declares the query params, with no controller,
 * so that `router.transitionTo({ queryParams })` writes them to the URL.
 * The `url-state` service reads and writes them.
 */
export default class ApplicationRoute extends Route {
  @service declare blocklist: BlocklistService;

  queryParams = {
    [PARAMS.seed]: { refreshModel: false },
    [PARAMS.list]: { refreshModel: false },
    [PARAMS.minRating]: { refreshModel: false },
  };

  async beforeModel() {
    /**
     * Not awaited: the radio starts with the list in the repository, and a newer list replaces it.
     */
    this.blocklist.checkForUpdate();
    await setupTabster(this);
  }
}
