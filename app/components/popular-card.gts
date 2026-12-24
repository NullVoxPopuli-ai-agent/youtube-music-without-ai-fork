import type { TOC } from "@ember/component/template-only";
import type { PopularSong } from "#utils/listenbrainz.ts";

/**
 * A song from ListenBrainz on a shelf of the Home tile. ListenBrainz names songs, not videos,
 * so a click searches YouTube for it.
 */
export const PopularCard: TOC<{
  Args: { song: PopularSong; onFind: (song: PopularSong) => void };
}> = <template>
  <button
    type="button"
    class="card"
    {{on "click" (fn @onFind @song)}}
    data-test-popular-card={{@song.title}}
  >
    {{#if @song.cover}}
      <img class="art" src={{@song.cover}} alt="" loading="lazy" />
    {{else}}
      <span class="art"></span>
    {{/if}}
    <span class="title">{{@song.title}}</span>
    <span class="artist">{{@song.artist}}</span>
  </button>

  <style scoped>
    .card {
      display: grid;
      align-content: start;
      gap: var(--gap-1);
      flex: none;
      inline-size: 9rem;
      padding: 0;
      border: 0;
      background: none;
      font: inherit;
      color: inherit;
      text-align: start;
      cursor: pointer;
    }

    .art {
      display: block;
      inline-size: 100%;
      aspect-ratio: 1;
      object-fit: cover;
      border-radius: var(--radius);
      background: color-mix(in oklab, var(--color-text) 10%, transparent);
    }

    .card:hover .title {
      text-decoration: underline;
    }

    .title,
    .artist {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .title {
      font-size: 0.875rem;
    }

    .artist {
      font-size: 0.8125rem;
      color: var(--color-muted-text);
    }
  </style>
</template>;
