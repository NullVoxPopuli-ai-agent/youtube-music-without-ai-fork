import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { Dialog } from "nvp.ui/dialog";

import { SiteLink } from "#components/site-link.gts";

import type LocalDataService from "#services/local-data.ts";

/**
 * Asks before a sign-out, because it also deletes the data in this browser.
 */
export class SignOutDialog extends Component {
  @service("local-data") declare localData: LocalDataService;

  <template>
    <Dialog @open={{this.localData.asking}} @onClose={{this.localData.cancel}} as |d|>
      <d.Dialog @title="Sign out?" closedby="any" data-test-sign-out-dialog>
        <:default>
          <div class="text">
            <p>This also deletes from this browser:</p>
            <ul>
              <li>History</li>
              <li>Skipped songs and stats</li>
              <li>Thumbs up, thumbs down, and "suspected AI" flags</li>
              <li>Your mixes on Home</li>
              <li>Open Artist, Album, Song credits, Lyrics, and Similar songs tiles</li>
              <li>The Discover list on Home</li>
              <li>Saved lookups of albums, credits, song versions, and MusicBrainz recordings</li>
            </ul>
            <p>Your settings, your tile layout, and the artists that you allowed with Undo stay.
              Nothing changes on
              <SiteLink @name="YouTube" />: your ratings and playlists there stay too.</p>
          </div>
        </:default>
        <:footer>
          <Button @onClick={{this.localData.cancel}} data-test-cancel-sign-out>Cancel</Button>
          <Button
            @variant="primary"
            @onClick={{this.localData.signOut}}
            data-test-confirm-sign-out
          >Sign out and delete</Button>
        </:footer>
      </d.Dialog>
    </Dialog>

    <style scoped>
      .text {
        max-inline-size: 28rem;
        line-height: 1.5;
      }

      p {
        margin: 0;
      }

      ul {
        margin: var(--gap-2) 0;
        padding-inline-start: 1.25rem;
      }
    </style>
  </template>
}
