import Component from "@glimmer/component";
import { service } from "@ember/service";

import { modifier } from "ember-modifier";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { SiteText } from "#components/site-link.gts";
import { loadYouTubeApi } from "#utils/youtube.ts";

import type RadioService from "#services/radio.ts";
import type SongsService from "#services/songs.ts";

interface Signature {
  Element: HTMLDivElement;
}

class YouTubeMix extends Component<Signature> {
  @service declare radio: RadioService;

  api = loadYouTubeApi();

  get error() {
    const { error } = getPromiseState(this.api);

    return error ? "The YouTube player did not load. Check the network connection." : undefined;
  }

  /**
   * The YouTube API replaces its element with an iframe,
   * so it gets an element that Ember does not render.
   */
  mount = modifier((container: HTMLElement) => {
    const target = document.createElement("div");
    let player: YT.Player | undefined;
    let destroyed = false;

    container.append(target);

    void this.api.then((YT) => {
      if (destroyed) return;

      player = new YT.Player(target, {
        width: "100%",
        height: "100%",
        /**
         * No list here: when the player is ready, the radio loads what the URL says.
         */
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => this.radio.attach(event.target),
          onStateChange: this.radio.onStateChange,
          onError: this.radio.onError,
        },
      });
    });

    return () => {
      destroyed = true;
      this.radio.detach();
      player?.destroy();
      container.replaceChildren();
    };
  });

  <template>
    {{#if this.error}}
      <p class="player error" role="alert"><SiteText @text={{this.error}} /></p>
    {{else}}
      <div class="player" data-test-player ...attributes>
        <div class="frame" {{this.mount}}></div>
      </div>
    {{/if}}

    <style scoped>
      /**
       * The tiles move their content around the page, and an iframe that moves loads again,
       * which stops the song. So the player stays in one place in the page,
       * and CSS anchor positioning puts it over the screen of the Now playing tile.
       */
      .player {
        position: fixed;
        position-anchor: --radio-screen;
        position-visibility: anchors-visible;
        top: anchor(top);
        left: anchor(left);
        width: anchor-size(width);
        height: anchor-size(height);
        z-index: 1;
        margin: 0;
        border-radius: var(--radius);
        overflow: hidden;
        background: black;
      }

      /**
       * A maximized tile covers the Now playing tile, and the player stays out of the page.
       * Now playing has no title bar, so it is never the maximized tile.
       */
      :global(body:has(.nvp__tile-tree[data-maximized])) .player {
        visibility: hidden;
      }

      .frame {
        inline-size: 100%;
        block-size: 100%;
      }

      .frame > :global(iframe) {
        display: block;
        border: 0;
      }

      .error {
        display: grid;
        place-content: center;
        padding: var(--padding-3);
        color: white;
        text-align: center;
      }
    </style>
  </template>
}

/**
 * The hidden player of `ListReader`, which reads the songs of mixes.
 * It never plays. It is on the page from the start, because search and the tiles read lists
 * before any song plays.
 */
class ListReaderHost extends Component {
  @service declare songs: SongsService;

  api = loadYouTubeApi();

  /**
   * The YouTube API replaces its element, so it gets an element that Ember does not render.
   */
  mount = modifier((container: HTMLElement) => {
    const target = document.createElement("div");
    let remove: (() => void) | undefined;
    let destroyed = false;

    container.append(target);

    void this.api.then((YT) => {
      if (!destroyed) remove = this.songs.mixReader.mount(target, YT);
    });

    return () => {
      destroyed = true;
      remove?.();
      container.replaceChildren();
    };
  });

  <template>
    <div class="reader" aria-hidden="true" {{this.mount}}></div>

    <style scoped>
      /**
       * Out of sight and out of the way, but still loaded: a hidden iframe can stop loading.
       */
      .reader {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
      }
    </style>
  </template>
}

/**
 * The YouTube player, once the radio has a song to start from.
 * It shows over the element with `anchor-name: --radio-screen`.
 */
export class Player extends Component {
  @service declare radio: RadioService;

  <template>
    <ListReaderHost />
    {{! The browser's Back button can go to a URL without a song. The song that plays goes on. }}
    {{#if (or this.radio.list this.radio.seed this.radio.current)}}
      <YouTubeMix />
    {{/if}}
  </template>
}
