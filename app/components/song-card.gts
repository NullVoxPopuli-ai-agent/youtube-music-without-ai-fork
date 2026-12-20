import { ArtistLink } from "#components/artist-link.gts";

import type { TOC } from "@ember/component/template-only";
import type { Song } from "#utils/youtube.ts";

/**
 * A song on a shelf of the Home tile. A click starts a radio from it.
 */
export const SongCard: TOC<{
  Element: HTMLDivElement;
  Args: { song: Song; onPlay: (id: string) => void };
}> = <template>
  <div class="card" ...attributes>
    <button type="button" class="play" {{on "click" (fn @onPlay @song.id)}}>
      {{#if @song.thumbnail}}
        <img class="art" src={{@song.thumbnail}} alt="" loading="lazy" />
      {{else}}
        <span class="art"></span>
      {{/if}}
      <span class="title">{{@song.title}}</span>
    </button>
    <span class="author"><ArtistLink @song={{@song}} /></span>
  </div>

  <style scoped>
    .card {
      display: grid;
      align-content: start;
      gap: var(--gap-1);
      inline-size: 9rem;
      flex: none;
    }

    .play {
      display: grid;
      gap: var(--gap-1);
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      text-align: start;
      cursor: pointer;
    }

    .art {
      display: block;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--radius);
      background: color-mix(in oklab, var(--color-text) 10%, transparent);
    }

    .play:hover .title {
      text-decoration: underline;
    }

    .title,
    .author {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .title {
      font-size: 0.875rem;
    }

    .author {
      font-size: 0.8125rem;
      color: color-mix(in oklab, var(--color-text) 65%, transparent);
    }
  </style>
</template>;
