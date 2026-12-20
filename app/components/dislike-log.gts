import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Badge } from "nvp.ui/badge";
import { Button } from "nvp.ui/button";

import type DislikesService from "#services/dislikes.ts";
import type { DislikeState } from "#services/dislikes.ts";

const LABELS: Record<DislikeState, string> = {
  waiting: "Not sent",
  sending: "Sending",
  sent: "Disliked",
  failed: "Failed",
  undone: "Undone",
};

const VARIANTS: Record<DislikeState, "danger" | "primary" | "secondary" | "default"> = {
  waiting: "default",
  sending: "default",
  sent: "primary",
  failed: "danger",
  undone: "secondary",
};

function label(state: DislikeState) {
  return LABELS[state];
}

function variant(state: DislikeState) {
  return VARIANTS[state];
}

/**
 * The songs that the radio skipped, and where their dislikes are.
 */
export class DislikeLog extends Component {
  @service declare dislikes: DislikesService;

  <template>
    <div class="log">
      {{#if this.dislikes.entries.length}}
        <ul class="list">
          {{#each this.dislikes.entries as |entry|}}
            <li class="entry" data-test-dislike={{entry.song.id}}>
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
                  {{entry.song.author}}
                  · on Zoundhub as
                  <a
                    href="https://zoundhub.com/artist/{{entry.artist.slug}}"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{entry.artist.name}}</a>, rating
                  {{entry.artist.rating}}
                </span>
                {{#if entry.error}}
                  <span class="error">{{entry.error}}</span>
                {{/if}}
              </span>
              <Badge @variant={{variant entry.state}}>{{label entry.state}}</Badge>
              {{#unless (eq entry.state "undone")}}
                <Button
                  @variant="bare"
                  @tooltip="Not AI: take the dislike back and stop skipping this artist"
                  @onClick={{fn this.dislikes.undo entry}}
                >Undo</Button>
              {{/unless}}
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
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .author a {
        color: inherit;
      }

      .error {
        font-size: 0.875rem;
        color: var(--color-danger);
      }

      .empty {
        margin: 0;
      }
    </style>
  </template>
}
