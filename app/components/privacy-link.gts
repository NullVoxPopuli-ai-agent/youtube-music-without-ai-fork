import Component from "@glimmer/component";
import { service } from "@ember/service";

import type RouterService from "@ember/routing/router-service";

/**
 * The privacy policy, in a new tab, so that the song that plays keeps playing.
 */
export class PrivacyLink extends Component<{ Element: HTMLAnchorElement }> {
  @service declare router: RouterService;

  get href() {
    return this.router.urlFor("privacy");
  }

  <template>
    <a href={{this.href}} target="_blank" rel="noopener" data-test-privacy-link ...attributes>
      Privacy
    </a>
  </template>
}
