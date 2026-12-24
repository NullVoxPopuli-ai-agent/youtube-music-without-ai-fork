import Component from "@glimmer/component";
import { tracked } from "@glimmer/tracking";

interface Signature {
  Element: HTMLElement;
  Args: { src: string | undefined };
}

/**
 * A cover from the Cover Art Archive. ListenBrainz can name a cover that the archive no longer
 * has, so a cover that does not load shows as an empty box, not as a broken image.
 */
export class CoverArt extends Component<Signature> {
  /**
   * The address that did not load. A new address tries again.
   */
  @tracked failed: string | undefined;

  get src() {
    return this.args.src === this.failed ? undefined : this.args.src;
  }

  fail = () => {
    this.failed = this.args.src;
  };

  <template>
    {{#if this.src}}
      <img
        class="cover"
        src={{this.src}}
        alt=""
        loading="lazy"
        {{on "error" this.fail}}
        ...attributes
      />
    {{else}}
      <span class="cover" ...attributes></span>
    {{/if}}

    <style scoped>
      .cover {
        display: block;
        aspect-ratio: 1;
        object-fit: cover;
        border-radius: var(--radius);
        background: color-mix(in oklab, var(--color-text) 10%, transparent);
      }
    </style>
  </template>
}
