import Component from "@glimmer/component";
import { service } from "@ember/service";

import { StatusBar } from "nvp.ui/status-bar";

import { SiteText } from "#components/site-link.gts";

import type ErrorsService from "#services/errors.ts";

/**
 * The error of the last click that failed. It shows over the tiles, and takes no room on the page.
 * It stays until the user dismisses it, or clicks something else that can fail.
 */
export class ErrorBar extends Component {
  @service declare errors: ErrorsService;

  <template>
    {{#if this.errors.message}}
      <StatusBar
        @variant="error"
        @onDismiss={{this.errors.dismiss}}
        class="error-bar"
        data-test-error-bar
      >
        <SiteText @text={{this.errors.message}} />
      </StatusBar>
    {{/if}}

    <style scoped>
      .error-bar {
        --status-bar-padding-y: var(--padding-2);

        position: fixed;
        inset-inline: var(--gap-2);
        bottom: var(--gap-2);
        z-index: var(--z-site-nav);
        max-inline-size: 40rem;
        margin-inline: auto;
        border-radius: var(--radius);
        box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 40%);
      }

      /**
       * The width where the nvp.ui header moves to the bottom. The bar goes above it.
       */
      @media (width <= 480px) {
        .error-bar {
          bottom: calc(anchor(--app-header top) + var(--gap-2));
        }
      }
    </style>
  </template>
}
