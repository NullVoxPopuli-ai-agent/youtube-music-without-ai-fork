import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Badge } from "nvp.ui/badge";
import { Button } from "nvp.ui/button";

import { ArtistLink } from "#components/artist-link.gts";
import { SongActions } from "#components/song-actions.gts";
import { aiLabel } from "#utils/ammit.ts";

import type SkipsService from "#services/skips.ts";

/**
 * The songs that the radio skipped. Each one can get a thumbs down. A song of a listed artist
 * can get an Undo. A song skipped for its title, or because it is Made for Kids, has none.
 */
export class SkipHistory extends Component {
  @service declare skips: SkipsService;

  <template>
    <div class="log">
      {{#if this.skips.entries.length}}
        <ul class="list">
          {{#each this.skips.entries as |entry|}}
            <li class="entry" data-test-skip={{entry.song.id}}>
              <span class="text">
                <a
                  class="title"
                  href="https://music.youtube.com/watch?v={{entry.song.id}}"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {{entry.song.title}}
                </a>
                <span class="author">
                  <ArtistLink @song={{entry.song}} />
                  {{#if (not entry.artist)}}
                    ·
                    {{entry.reason}}
                  {{else if entry.artist.confidence}}
                    · on the list as
                    {{aiLabel entry.artist.confidence}}
                  {{/if}}
                </span>
              </span>
              {{#if entry.undone}}
                <Badge @variant="secondary">Undone</Badge>
              {{else}}
                {{#if entry.artist}}
                  <Button
                    @variant="bare"
                    @tooltip="Not AI: stop skipping this artist"
                    @onClick={{fn this.skips.undo entry}}
                  >Undo</Button>
                {{else}}
                  {{! Holds the column of Undo, so that the menus line up. }}
                  <span></span>
                {{/if}}
                <SongActions @id={{entry.song.id}} />
              {{/if}}
            </li>
          {{/each}}
        </ul>
      {{else}}
        <p class="empty">Songs that the radio skips show here.</p>
      {{/if}}
    </div>

    <style scoped>
      .list {
        display: grid;
        gap: var(--gap-2);
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .entry {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        align-items: center;
        gap: var(--gap-2);
      }

      .text {
        display: grid;
        min-inline-size: 0;
      }

      .title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: inherit;
      }

      .author,
      .empty {
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .author a {
        color: inherit;
      }

      .empty {
        margin: 0;
      }
    </style>
  </template>
}
