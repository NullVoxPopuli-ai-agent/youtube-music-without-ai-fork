import type { TOC } from "@ember/component/template-only";

const ROWS = [1, 2, 3];

/**
 * Empty rows with a moving light, in the shape of song rows, while a request runs.
 */
export const LoadingRows: TOC<{
  Element: HTMLDivElement;
  Args: {
    /**
     * What a screen reader says, such as "Searching…".
     */
    label: string;
  };
}> = <template>
  <div class="rows" role="status" aria-label={{@label}} data-test-loading ...attributes>
    {{#each ROWS key="@identity"}}
      <div class="row" aria-hidden="true">
        <span class="thumb shimmer"></span>
        <span class="text">
          <span class="line shimmer"></span>
          <span class="line short shimmer"></span>
        </span>
      </div>
    {{/each}}
  </div>

  <style scoped>
    .row {
      display: grid;
      grid-template-columns: 4rem minmax(0, 1fr);
      align-items: center;
      gap: var(--gap-2);
      padding-block: var(--padding-1);
    }

    .thumb {
      aspect-ratio: 16 / 9;
    }

    .text {
      display: grid;
      gap: var(--gap-1);
    }

    .line {
      block-size: 0.875rem;
      max-inline-size: 16rem;
      border-radius: var(--radius);
    }

    .short {
      max-inline-size: 8rem;
    }
  </style>
</template>;
