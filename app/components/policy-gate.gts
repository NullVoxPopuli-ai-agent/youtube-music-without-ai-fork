import Component from "@glimmer/component";
import { LinkTo } from "@ember/routing";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";

import { SiteLink } from "#components/site-link.gts";

import type HomeService from "#services/home.ts";
import type PolicyService from "#services/policy.ts";

/**
 * Shows the app only after the user accepts the privacy policy and the YouTube Terms of Service.
 */
export class PolicyGate extends Component<{ Blocks: { default: [] } }> {
  @service declare home: HomeService;
  @service declare policy: PolicyService;

  accept = () => {
    this.policy.accept();
    this.home.loadDiscover();
  };

  <template>
    {{#if this.policy.accepted}}
      {{yield}}
    {{else}}
      <main class="gate" data-test-policy-gate>
        <h1>YT Music (without AI)</h1>
        <p>A radio of
          <SiteLink @name="YouTube" />
          songs that skips artists who make music with AI.</p>
        <p>
          Before you start, read the
          <LinkTo @route="privacy">privacy policy</LinkTo>. The app plays songs from
          <SiteLink @name="YouTube" />, so you also agree to the
          <a
            href="https://www.youtube.com/t/terms"
            target="_blank"
            rel="noopener noreferrer"
          >YouTube Terms of Service</a>.
        </p>
        <Button @variant="primary" @onClick={{this.accept}} data-test-accept-policy>
          Accept
        </Button>
      </main>
    {{/if}}

    <style scoped>
      .gate {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: var(--gap-2);
        max-inline-size: 36rem;
        margin: 0 auto;
        padding: var(--padding-4) 1rem;
      }

      h1 {
        margin: 0;
        font-size: 1.5rem;
      }

      p {
        margin: 0;
        line-height: 1.5;
      }
    </style>
  </template>
}
