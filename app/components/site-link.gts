import { partsOf, SITES } from "#utils/sites.ts";

import type { TOC } from "@ember/component/template-only";
import type { SiteName } from "#utils/sites.ts";

const hrefOf = (name: SiteName) => SITES[name];

/**
 * The name of an outside site, as a link to its home page.
 * It opens in a new tab, so that the song that plays keeps playing.
 */
export const SiteLink: TOC<{ Element: HTMLAnchorElement; Args: { name: SiteName } }> = <template>
  <a
    href={{hrefOf @name}}
    target="_blank"
    rel="noopener noreferrer"
    data-test-site-link={{@name}}
    ...attributes
  >{{@name}}</a>
</template>;

/**
 * A text, such as an error message, with each site name in it as a link to the site's home page.
 */
export const SiteText: TOC<{ Args: { text: string | undefined } }> = <template>
  {{~#each (partsOf @text) as |part|~}}
    {{~#if part.href~}}
      <a
        href={{part.href}}
        target="_blank"
        rel="noopener noreferrer"
        data-test-site-link={{part.text}}
      >{{part.text}}</a>
    {{~else~}}
      {{part.text}}
    {{~/if~}}
  {{~/each~}}
</template>;
