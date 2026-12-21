import { tracked } from "@glimmer/tracking";
import Service from "@ember/service";

import {
  addToPlaylist,
  channelPlaylists,
  channelSongs,
  findTopicChannel,
  followedArtists,
  type Found,
  getRating,
  GOOGLE_CLIENT_ID,
  likedSongs,
  listPlaylists,
  loadGoogleIdentity,
  type Playlist,
  playlistSongs,
  rateVideo,
  type Rating,
  type Reader,
  search,
  searchAlbums,
  type SearchKind,
  searchMusic,
  type SearchResults,
  SignInRequired,
  type TokenResponse,
  topMusic,
  type Video,
  type VideoDetails,
  videoDetails,
  videosById,
  YOUTUBE_API_KEY,
  YOUTUBE_SCOPE,
} from "#utils/google.ts";

import type { Song } from "#utils/youtube.ts";

/**
 * Google gives tokens for an hour. Its answer says how long, and this is for an answer without it.
 */
const DEFAULT_LIFETIME_SECONDS = 3600;
const EARLY_SECONDS = 60;

/**
 * The Google account that dislikes go to.
 *
 * The token lives in memory only, for about an hour. Playing and skipping need no token.
 * After the hour, the next click that needs YouTube gets a new token first. Google skips
 * the consent screen for an account that already agreed, so its window opens and closes.
 */
export default class AccountService extends Service {
  @tracked token: string | undefined;
  @tracked signingIn: Promise<void> | undefined;

  /**
   * When the token stops working, a minute early, so that no call runs with an old token.
   * The timer can run late in a background tab, so `ensureSignedIn` checks the time too.
   */
  #expiresAt = 0;
  #expiry: ReturnType<typeof setTimeout> | undefined;

  get configured() {
    return GOOGLE_CLIENT_ID !== undefined;
  }

  get signedIn() {
    return this.token !== undefined;
  }

  /**
   * Who reads public data from the Data API: the app's key, or else the sign-in.
   * The key comes first, because it does not run out after an hour.
   */
  get reader(): Reader | undefined {
    if (YOUTUBE_API_KEY) return { key: YOUTUBE_API_KEY };
    if (this.token && Date.now() < this.#expiresAt) return { token: this.token };

    return undefined;
  }

  /**
   * Opens Google's sign-in window. Call it from a click, or the browser blocks the window.
   */
  signIn = () => {
    this.signingIn = this.#requestToken();
  };

  async #requestToken() {
    const clientId = GOOGLE_CLIENT_ID;

    if (!clientId) throw new Error("Set VITE_GOOGLE_CLIENT_ID in .env.local to sign in.");

    const google = await loadGoogleIdentity();

    await new Promise<void>((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: YOUTUBE_SCOPE,
        callback: (response: TokenResponse) => {
          if (!response.access_token) {
            reject(
              new Error(
                response.error_description ?? response.error ?? "Google did not sign you in.",
              ),
            );

            return;
          }

          this.#keep(response.access_token, response.expires_in ?? DEFAULT_LIFETIME_SECONDS);
          resolve();
        },
        error_callback: (error) =>
          reject(new Error(error.message ?? `Google sign-in stopped (${error.type}).`)),
      });

      client.requestAccessToken({ prompt: "" });
    });
  }

  #keep(token: string, lifetimeSeconds: number) {
    const lifetime = Math.max(0, lifetimeSeconds - EARLY_SECONDS) * 1000;

    clearTimeout(this.#expiry);
    this.token = token;
    this.#expiresAt = Date.now() + lifetime;
    this.#expiry = setTimeout(() => (this.token = undefined), lifetime);
  }

  willDestroy() {
    super.willDestroy();
    clearTimeout(this.#expiry);
  }

  signOut = () => {
    const token = this.token;

    clearTimeout(this.#expiry);
    this.token = undefined;

    if (token) void loadGoogleIdentity().then((google) => google.accounts.oauth2.revoke(token));
  };

  /**
   * Call it from a click: without a sign-in, it opens Google's sign-in window,
   * and the browser allows that window only during a click.
   */
  async ensureSignedIn() {
    if (this.signedIn && Date.now() < this.#expiresAt) return;

    this.signIn();
    await this.signingIn;
  }

  async search(query: string, kinds: SearchKind[]): Promise<SearchResults> {
    return this.#withToken((token) => search(token, query, kinds));
  }

  async videoDetails(id: string): Promise<VideoDetails | undefined> {
    return this.#withToken((token) => videoDetails(token, id));
  }

  async channelPlaylists(channelId: string): Promise<Found[]> {
    return this.#withToken((token) => channelPlaylists(token, channelId));
  }

  async channelSongs(channelId: string): Promise<Found[]> {
    return this.#withToken((token) => channelSongs(token, channelId));
  }

  async searchAlbums(query: string): Promise<Found[]> {
    return this.#withToken((token) => searchAlbums(token, query));
  }

  async findTopicChannel(name: string): Promise<string | undefined> {
    return this.#withToken((token) => findTopicChannel(token, name));
  }

  async searchMusic(query: string): Promise<Found[]> {
    return this.#withToken((token) => searchMusic(token, query));
  }

  async topMusic(regionCode: string): Promise<Found[]> {
    return this.#withToken((token) => topMusic(token, regionCode));
  }

  async likedSongs(): Promise<Found[]> {
    return this.#withToken((token) => likedSongs(token));
  }

  async followedArtists(): Promise<Found[]> {
    return this.#withToken((token) => followedArtists(token));
  }

  async playlists(): Promise<Playlist[]> {
    return this.#withToken((token) => listPlaylists(token));
  }

  async addToPlaylist(playlistId: string, videoId: string) {
    await this.#withToken((token) => addToPlaylist(token, playlistId, videoId));
  }

  async rate(id: string, rating: Rating) {
    await this.#withToken((token) => rateVideo(token, id, rating));
  }

  async ratingOf(id: string): Promise<Rating> {
    return this.#withToken((token) => getRating(token, id));
  }

  async playlistSongs(list: string): Promise<Song[]> {
    return this.#withReader((reader) => playlistSongs(reader, list));
  }

  async videos(ids: string[]): Promise<Video[]> {
    return this.#withReader((reader) => videosById(reader, ids));
  }

  async #withReader<T>(call: (reader: Reader) => Promise<T>): Promise<T> {
    const reader = this.reader;

    if (!reader) throw new SignInRequired("Sign in to read lists from YouTube.");

    try {
      return await call(reader);
    } catch (error) {
      if (error instanceof SignInRequired && "token" in reader) this.token = undefined;

      throw error;
    }
  }

  /**
   * A token that Google refused is old, so the next call asks the user to sign in again.
   */
  async #withToken<T>(call: (token: string) => Promise<T>): Promise<T> {
    if (!this.token) throw new SignInRequired("Sign in to rate songs on YouTube.");

    try {
      return await call(this.token);
    } catch (error) {
      if (error instanceof SignInRequired) this.token = undefined;

      throw error;
    }
  }
}
