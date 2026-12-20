import Component from "@glimmer/component";
import { service } from "@ember/service";

import { modifier } from "ember-modifier";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { loadYouTubeApi, mixOf } from "#utils/youtube.ts";

import type RadioService from "#services/radio.ts";

interface Signature {
  Element: HTMLDivElement;
  Args: {
    /**
     * The song that the first mix starts from.
     * Later songs go through the radio service, to the same player.
     */
    seed: string;
  };
}

class YouTubeMix extends Component<Signature> {
  @service declare radio: RadioService;

  api = loadYouTubeApi();

  /**
   * Read once: a new seed loads a new mix into this player, not a new player.
   */
  seed = this.args.seed;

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
        playerVars: {
          listType: "playlist",
          list: mixOf(this.seed),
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
      <p role="alert">{{this.error}}</p>
    {{else}}
      <div class="player" data-test-player {{this.mount}} ...attributes></div>
    {{/if}}

    <style scoped>
      .player {
        aspect-ratio: 16 / 9;
        inline-size: 100%;
        border-radius: var(--radius);
        overflow: hidden;
        background: black;
      }

      .player > :global(iframe) {
        display: block;
        border: 0;
      }
    </style>
  </template>
}

/**
 * The player, once the radio has a song to start from.
 */
export class Player extends Component {
  @service declare radio: RadioService;

  <template>
    {{#if this.radio.seed}}
      <YouTubeMix @seed={{this.radio.seed}} />
    {{/if}}
  </template>
}
