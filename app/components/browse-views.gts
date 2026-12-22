import Component from "@glimmer/component";
import { service } from "@ember/service";

import { Button } from "nvp.ui/button";
import { getPromiseState } from "reactiveweb/get-promise-state";

import { ArtistLink } from "#components/artist-link.gts";
import { FoundRow } from "#components/found-row.gts";
import { LoadingRows } from "#components/loading-rows.gts";
import { PlayableSong } from "#components/playable-song.gts";
import { SiteLink, SiteText } from "#components/site-link.gts";
import { messageOf } from "#utils/errors.ts";
import { uploadsOf } from "#utils/google.ts";

import type { TOC } from "@ember/component/template-only";
import type BrowseService from "#services/browse.ts";
import type RadioService from "#services/radio.ts";
import type { AlbumPage, ArtistPage } from "#utils/browse-pages.ts";
import type { Found } from "#utils/google.ts";
import type { Song } from "#utils/youtube.ts";

function songIn(known: Map<string, Song>, id: string) {
  return known.get(id);
}

function errorOf(error: { original?: unknown } | null | undefined) {
  return messageOf(error, "YouTube did not answer.");
}

/**
 * Song rows with Play and the ⋮ menu. Play plays the song now, and then the queue goes on.
 */
const SongList: TOC<{
  Args: { ids: readonly string[]; known: Map<string, Song> };
}> = <template>
  <ul class="list">
    {{#each @ids key="@identity" as |id|}}
      <li>
        <PlayableSong @id={{id}} @song={{songIn @known id}} />
      </li>
    {{/each}}
  </ul>

  <style scoped>
    .list {
      margin: 0 calc(-1 * var(--padding-3));
      padding: 0;
      list-style: none;
    }
  </style>
</template>;

/**
 * A tile that came back after a reload shows its name only, so that no load starts without a click.
 */
const LoadButton: TOC<{ Args: { page: ArtistPage | AlbumPage } }> = <template>
  <Button class="load" @onClick={{@page.load}} data-test-load-page>Load songs</Button>

  <style scoped>
    .load {
      justify-self: start;
    }
  </style>
</template>;

/**
 * The Artist tile: albums and singles, songs from them, and music videos.
 */
export class ArtistView extends Component<{ Args: { page: ArtistPage } }> {
  @service declare browse: BrowseService;
  @service declare radio: RadioService;

  get albums() {
    const { albums } = this.args.page;

    return albums ? getPromiseState(albums) : undefined;
  }

  get songs() {
    const { songs } = this.args.page;

    return songs ? getPromiseState(songs) : undefined;
  }

  get videos() {
    const { videos } = this.args.page;

    return videos ? getPromiseState(videos) : undefined;
  }

  get musicUrl() {
    const artist = this.args.page.ref;
    const channel = artist.topicId ?? artist.channelId;

    return channel ? `https://music.youtube.com/channel/${channel}` : undefined;
  }

  playAlbum = (album: Found) => this.radio.playList(album.id);

  openAlbum = (album: Found) =>
    this.browse.openAlbum({ list: album.id, title: album.title, artist: this.args.page.ref });

  playVideos = () => {
    const channel = this.args.page.ref.channelId;

    if (channel) this.radio.playList(uploadsOf(channel));
  };

  <template>
    <div class="view" data-test-artist>
      <div class="head">
        <h3>{{@page.ref.name}}</h3>
        {{#if this.musicUrl}}
          <a href={{this.musicUrl}} target="_blank" rel="noopener noreferrer">Open in YouTube Music</a>
        {{/if}}
      </div>

      {{#if @page.loaded}}
        <section>
          <h4>Albums and singles</h4>
          {{#if this.albums.isLoading}}
            <LoadingRows @label="Loading…" />
          {{else if this.albums.error}}
            <p class="error" role="alert"><SiteText @text={{errorOf this.albums.error}} /></p>
          {{else}}
            <ul class="rows">
              {{#each this.albums.resolved key="id" as |album|}}
                <li>
                  <FoundRow
                    @found={{album}}
                    @onPlay={{fn this.playAlbum album}}
                    @onOpen={{fn this.openAlbum album}}
                  />
                </li>
              {{else}}
                <li class="note"><SiteLink @name="YouTube" /> lists no albums for this artist.</li>
              {{/each}}
            </ul>
          {{/if}}
        </section>

        <section>
          <h4>Songs</h4>
          {{#if this.songs.isLoading}}
            <LoadingRows @label="Loading…" />
          {{else if this.songs.error}}
            <p class="error" role="alert" data-test-artist-songs-error><SiteText
                @text={{errorOf this.songs.error}}
              /></p>
          {{else if this.songs.resolved}}
            <SongList @ids={{this.songs.resolved}} @known={{@page.known}} />
          {{/if}}
        </section>

        {{#if this.videos}}
          <section>
            <div class="head">
              <h4>Music videos</h4>
              <Button @variant="bare" @onClick={{this.playVideos}}>Play all</Button>
            </div>
            {{#if this.videos.isLoading}}
              <LoadingRows @label="Loading…" />
            {{else if this.videos.resolved}}
              <SongList @ids={{this.videos.resolved}} @known={{@page.known}} />
            {{/if}}
          </section>
        {{/if}}
      {{else}}
        <LoadButton @page={{@page}} />
      {{/if}}
    </div>

    <style scoped>
      .view,
      section {
        display: grid;
        gap: var(--gap-2);
      }

      .view {
        gap: var(--gap-4);
      }

      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--gap-2);
      }

      h3,
      h4 {
        margin: 0;
      }

      h4 {
        font-size: 0.875rem;
      }

      .head a {
        font-size: 0.875rem;
        color: inherit;
      }

      .rows {
        margin: 0 calc(-1 * var(--padding-3));
        padding: 0;
        list-style: none;
      }

      .rows > .note {
        padding-inline: var(--padding-3);
      }

      .note {
        margin: 0;
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .error {
        margin: 0;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}

/**
 * The Album tile: its songs, and Play album.
 */
export class AlbumView extends Component<{ Args: { page: AlbumPage } }> {
  @service declare radio: RadioService;

  get songs() {
    const { songs } = this.args.page;

    return songs ? getPromiseState(songs) : undefined;
  }

  playAlbum = () => this.radio.playList(this.args.page.ref.list);

  <template>
    <div class="view" data-test-album>
      <div class="head">
        <div>
          <h3>{{@page.ref.title}}</h3>
          {{#if @page.ref.artist}}
            <p class="by"><ArtistLink @artist={{@page.ref.artist}} /></p>
          {{/if}}
        </div>
        <Button @variant="primary" @onClick={{this.playAlbum}} data-test-play-album>Play album</Button>
      </div>
      <a
        class="link"
        href="https://music.youtube.com/playlist?list={{@page.ref.list}}"
        target="_blank"
        rel="noopener noreferrer"
      >Open in YouTube Music</a>

      {{#unless @page.loaded}}
        <LoadButton @page={{@page}} />
      {{/unless}}

      {{#if this.songs.isLoading}}
        <LoadingRows @label="Loading…" />
      {{else if this.songs.error}}
        <p class="error" role="alert"><SiteText @text={{errorOf this.songs.error}} /></p>
      {{else if this.songs.resolved}}
        <SongList @ids={{this.songs.resolved}} @known={{@page.known}} />
      {{/if}}
    </div>

    <style scoped>
      .view {
        display: grid;
        gap: var(--gap-2);
      }

      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--gap-2);
      }

      h3 {
        margin: 0;
      }

      .by {
        margin: 0;
      }

      .link {
        font-size: 0.875rem;
        color: inherit;
      }

      .note {
        margin: 0;
        font-size: 0.875rem;
        color: var(--color-muted-text);
      }

      .error {
        margin: 0;
        color: var(--color-danger-text);
      }
    </style>
  </template>
}
