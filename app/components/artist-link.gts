import Component from "@glimmer/component";
import { service } from "@ember/service";

import type BrowseService from "#services/browse.ts";
import type { ArtistRef } from "#services/browse.ts";
import type { Song } from "#utils/youtube.ts";

const TOPIC = /\s+-\s+Topic$/i;

interface Signature {
  Element: HTMLButtonElement;
  Args: {
    /**
     * The artist of this song: its channel, when the song carries it.
     */
    song?: Song;
    /**
     * An artist that is already known.
     */
    artist?: ArtistRef;
  };
  Blocks: { default: [] };
}

/**
 * A button that looks like a link, and opens the Artist tile.
 */
export class ArtistLink extends Component<Signature> {
  @service declare browse: BrowseService;

  /**
   * The artist's name, without " - Topic": that is the name of YouTube's channel, not of the artist.
   */
  get label() {
    return (this.args.artist?.name ?? this.args.song?.author ?? "").replace(TOPIC, "");
  }

  /**
   * A song with its channel opens the artist for free. Without it, a 1-unit call finds the channel.
   */
  open = () => {
    const { artist, song } = this.args;

    if (artist) {
      this.browse.openArtist(artist);
    } else if (song?.channelId) {
      const name = song.author.replace(TOPIC, "").replace(/VEVO$/i, "");

      this.browse.openArtist(
        TOPIC.test(song.author)
          ? { name, topicId: song.channelId }
          : { name, channelId: song.channelId },
      );
    } else if (song) {
      this.browse.goToArtist(song.id);
    }
  };

  <template>
    <button type="button" class="link" {{on "click" this.open}} data-test-artist-link ...attributes>
      {{#if (has-block)}}{{yield}}{{else}}{{this.label}}{{/if}}
    </button>

    <style scoped>
      .link {
        display: inline;
        max-inline-size: 100%;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        text-decoration: underline;
        text-decoration-color: color-mix(in oklab, currentColor 35%, transparent);
        text-underline-offset: 0.15em;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        cursor: pointer;
      }

      .link:hover {
        text-decoration-color: currentColor;
      }
    </style>
  </template>
}
