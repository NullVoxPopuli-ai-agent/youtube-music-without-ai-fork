import Component from "@glimmer/component";
import { service } from "@ember/service";

import { ToggleButton } from "nvp.ui/toggle-button";

import { SongMenu } from "#components/song-menu.gts";
import FlaggedIcon from "~icons/material-symbols/flag";
import FlagIcon from "~icons/material-symbols/flag-outline";

import type FlagsService from "#services/flags.ts";

interface Signature {
  Element: HTMLSpanElement;
  Args: {
    id: string;
    /**
     * The flag is for songs that have not played yet. A list of skipped songs does not need it.
     */
    flag?: boolean;
  };
}

/**
 * The buttons that each list of songs has: a "suspected AI" flag, and the ⋮ menu
 * with thumbs up, thumbs down and the other actions.
 */
export class SongActions extends Component<Signature> {
  @service declare flags: FlagsService;

  get flagged() {
    return this.flags.has(this.args.id);
  }

  toggleFlag = () => this.flags.toggle(this.args.id);

  <template>
    <span class="actions" ...attributes>
      {{#if @flag}}
        <ToggleButton
          @variant="bare"
          @pressed={{this.flagged}}
          @tooltip={{if this.flagged "Remove the suspected AI flag" "Flag as suspected AI"}}
          @onClick={{this.toggleFlag}}
          aria-label="Suspected AI"
          data-test-flag={{@id}}
        >
          {{#if this.flagged}}
            <FlaggedIcon aria-hidden="true" />
          {{else}}
            <FlagIcon aria-hidden="true" />
          {{/if}}
        </ToggleButton>
      {{/if}}
      <SongMenu @id={{@id}} />
    </span>

    <style scoped>
      .actions {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: end;
        gap: var(--gap-1);
      }

      .actions :global(svg) {
        inline-size: 1.25rem;
        block-size: 1.25rem;
      }
    </style>
  </template>
}
