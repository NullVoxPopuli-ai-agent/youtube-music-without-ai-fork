import { SongMenu } from "#components/song-menu.gts";

import type { TOC } from "@ember/component/template-only";

/**
 * The ⋮ menu at the end of each song row: thumbs up and down, the "suspected AI" flag,
 * Start radio, the album and the artist, and the links.
 */
export const SongActions: TOC<{ Element: HTMLSpanElement; Args: { id: string } }> = <template>
  <span class="actions" ...attributes>
    <SongMenu @id={{@id}} />
  </span>

  <style scoped>
    .actions {
      display: inline-flex;
      align-items: center;
    }
  </style>
</template>;
