import Component from "@glimmer/component";
import { cached } from "@glimmer/tracking";
import { service } from "@ember/service";

import { ArtistLink } from "#components/artist-link.gts";

import type RatingsService from "#services/ratings.ts";
import type SkipsService from "#services/skips.ts";
import type { ZoundhubArtist } from "#utils/zoundhub.ts";

const DAY = 24 * 60 * 60 * 1000;
const TOP_ARTISTS = 5;

const numbers = new Intl.NumberFormat();
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function count(value: number) {
  return numbers.format(value);
}

function date(value: string) {
  return dates.format(new Date(value));
}

/**
 * Numbers from the list of skipped songs. Songs that the user undid are not AI, so they do not count.
 */
export class Stats extends Component {
  @service declare skips: SkipsService;
  @service declare ratings: RatingsService;

  @cached
  get stats() {
    const now = Date.now();
    const byArtist = new Map<string, { artist: ZoundhubArtist; songs: number }>();
    let skipped = 0;
    let disliked = 0;
    let undone = 0;
    let lastWeek = 0;
    let first: string | undefined;

    for (const entry of this.skips.entries) {
      if (entry.undone) {
        undone++;
        continue;
      }

      skipped++;
      if (this.ratings.known(entry.song.id) === "dislike") disliked++;
      if (now - Date.parse(entry.at) < 7 * DAY) lastWeek++;
      if (!first || entry.at < first) first = entry.at;

      const counted = byArtist.get(entry.artist.id);

      if (counted) {
        counted.songs++;
      } else {
        byArtist.set(entry.artist.id, { artist: entry.artist, songs: 1 });
      }
    }

    const topArtists = Array.from(byArtist.values())
      .sort((a, b) => b.songs - a.songs)
      .slice(0, TOP_ARTISTS);

    return { skipped, disliked, artists: byArtist.size, undone, lastWeek, first, topArtists };
  }

  <template>
    <div class="stats" data-test-stats>
      {{#if this.stats.skipped}}
        <dl class="numbers">
          <div>
            <dt>Skipped</dt>
            <dd data-test-stat="skipped">{{count this.stats.skipped}}</dd>
          </div>
          <div>
            <dt>Last 7 days</dt>
            <dd data-test-stat="last-week">{{count this.stats.lastWeek}}</dd>
          </div>
          <div>
            <dt>Thumbs down</dt>
            <dd data-test-stat="disliked">{{count this.stats.disliked}}</dd>
          </div>
          <div>
            <dt>Artists</dt>
            <dd data-test-stat="artists">{{count this.stats.artists}}</dd>
          </div>
        </dl>

        <h3>Most skipped artists</h3>
        <ol class="artists">
          {{#each this.stats.topArtists as |top|}}
            <li>
              <ArtistLink @artist={{hash name=top.artist.name}} />
              <a
                class="zoundhub"
                href="https://zoundhub.com/artist/{{top.artist.slug}}"
                target="_blank"
                rel="noopener noreferrer"
              >on Zoundhub</a>
              <span class="muted">{{count top.songs}}</span>
            </li>
          {{/each}}
        </ol>

        <p class="muted">
          Since
          {{#if this.stats.first}}{{date this.stats.first}}{{/if}}.
          {{#if this.stats.undone}}
            {{count this.stats.undone}}
            undone, not counted.
          {{/if}}
          Kept in this browser.
        </p>
      {{else}}
        <p class="muted">Numbers show here after the radio skips a song.</p>
      {{/if}}
    </div>

    <style scoped>
      .stats {
        display: grid;
        gap: var(--gap-2);
      }

      .numbers {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--gap-2);
        margin: 0;
      }

      .numbers div {
        display: grid;
        padding: var(--padding-2);
        border-radius: var(--radius);
        background: color-mix(in oklab, var(--color-text) 8%, transparent);
      }

      .numbers dt {
        font-size: 0.875rem;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }

      .numbers dd {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
      }

      h3 {
        margin: 0;
        font-size: 0.875rem;
      }

      .artists {
        display: grid;
        gap: var(--gap-1);
        margin: 0;
        padding: 0;
        list-style: none;
      }

      .artists li {
        display: flex;
        justify-content: space-between;
        gap: var(--gap-2);
      }

      .artists a {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: inherit;
      }

      .muted {
        margin: 0;
        font-size: 0.875rem;
        color: color-mix(in oklab, var(--color-text) 65%, transparent);
      }
    </style>
  </template>
}
