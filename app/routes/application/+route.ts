import Route from "@ember/routing/route";

import { setupTabster } from "ember-primitives/tabster";

import { PARAMS } from "#utils/params.ts";

/**
 * Declares the query params, with no controller,
 * so that `router.transitionTo({ queryParams })` writes them to the URL.
 * The `url-state` service reads and writes them.
 */
export default class ApplicationRoute extends Route {
  queryParams = {
    [PARAMS.seed]: { refreshModel: false },
    [PARAMS.list]: { refreshModel: false },
    [PARAMS.confirmedOnly]: { refreshModel: false },
  };

  async beforeModel() {
    await setupTabster(this);
  }
}
