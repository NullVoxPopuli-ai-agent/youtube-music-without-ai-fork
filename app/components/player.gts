import Component from "@glimmer/component";
import { service } from "@ember/service";

import { modifier } from "ember-modifier";
import { ToggleButton } from "nvp.ui/toggle-button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { loadYouTubeApi, mixOf } from "#utils/youtube.ts";
import FlaggedIcon from "~icons/material-symbols/flag";
import FlagIcon from "~icons/material-symbols/flag-outline";

import type FlagsService from "#services/flags.ts";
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
  @service declare flags: FlagsService;

  get flagged() {
    const id = this.radio.current;

    return id ? this.flags.has(id) : false;
  }

  toggleFlag = () => {
    const id = this.radio.current;

    if (id) this.flags.toggle(id);
  };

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
      <p class="player error" role="alert">{{this.error}}</p>
    {{else}}
      <div class="player" data-test-player ...attributes>
        <div class="frame" {{this.mount}}></div>
        {{#if this.radio.current}}
          {{! In the layer of the player, over its top right corner, so it takes no room from the song. }}
          <ToggleButton
            class="ai-flag"
            @variant="bare"
            @pressed={{this.flagged}}
            @onClick={{this.toggleFlag}}
            @tooltip={{if this.flagged "Remove the suspected AI flag" "Flag as suspected AI"}}
            data-flagged={{if this.flagged "flagged"}}
            data-test-now-flag
          >
            {{#if this.flagged}}
              <FlaggedIcon aria-hidden="true" />
              Suspected AI
            {{else}}
              <FlagIcon aria-hidden="true" />
              AI?
            {{/if}}
          </ToggleButton>
        {{/if}}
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

      .frame {
        inline-size: 100%;
        block-size: 100%;
      }

      .frame > :global(iframe) {
        display: block;
        border: 0;
      }

      .ai-flag {
        position: absolute;
        top: var(--padding-2);
        right: var(--padding-2);
        min-block-size: 0;
        padding: 0 var(--padding-2);
        font-size: 0.8125rem;
        line-height: 1.5rem;
        background: color-mix(in oklab, var(--window-background) 85%, transparent);
      }

      .ai-flag :global(svg) {
        inline-size: 1rem;
        block-size: 1rem;
      }

      .ai-flag[data-flagged] {
        background: color-mix(in oklab, var(--window-background), var(--color-secondary) 25%);
        color: var(--color-secondary);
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
 * The YouTube player, once the radio has a song to start from.
 * It shows over the element with `anchor-name: --radio-screen`.
 */
export class Player extends Component {
  @service declare radio: RadioService;

  <template>
    {{#if this.radio.seed}}
      <YouTubeMix @seed={{this.radio.seed}} />
    {{/if}}
  </template>
}
