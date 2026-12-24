import Route from "@ember/routing/route";
import { service } from "@ember/service";

import { setupTabster } from "ember-primitives/tabster";

import { PARAMS } from "#utils/params.ts";

import type HomeService from "#services/home.ts";
import type LibraryService from "#services/library.ts";
import type PolicyService from "#services/policy.ts";

/**
 * Declares the query params, with no controller,
 * so that `router.transitionTo({ queryParams })` writes them to the URL.
 * The `url-state` service reads and writes them.
 */
export default class ApplicationRoute extends Route {
  @service declare home: HomeService;
  @service declare library: LibraryService;
  @service declare policy: PolicyService;

  queryParams = {
    [PARAMS.seed]: { refreshModel: false },
    [PARAMS.list]: { refreshModel: false },
    [PARAMS.confirmedOnly]: { refreshModel: false },
  };

  async beforeModel() {
    if (this.policy.accepted) {
      this.home.loadDiscover();
      /**
       * The tab keeps the sign-in through a reload, so the open library tiles load again.
       */
      this.library.loadShown();
    }

    await setupTabster(this);
  }
}
