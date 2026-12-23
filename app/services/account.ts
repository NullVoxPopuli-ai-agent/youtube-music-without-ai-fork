import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import {
  addToPlaylist,
  channelPlaylists,
  channelSongs,
  findTopicChannel,
  followedArtists,
  type Found,
  getRatings,
  GOOGLE_CLIENT_ID,
  likedSongs,
  listPlaylists,
  loadGoogleIdentity,
  type Playlist,
  playlistSongs,
  rateVideo,
  type Rating,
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
  YOUTUBE_SCOPE,
} from "#utils/google.ts";
import { readSession, writeSession } from "#utils/storage.ts";

import type Owner from "@ember/owner";
import type ErrorsService from "#services/errors.ts";
import type { Song } from "#utils/youtube.ts";

const TOKEN_KEY = "radio-filter/token";

/**
 * Why a control that needs Google is off, when the build has no OAuth client.
 */
const NOT_CONFIGURED = "Google sign-in is not set up for this app yet";

interface SavedToken {
  token: string;
  expiresAt: number;
}

/**
 * Google gives tokens for an hour. Its answer says how long, and this is for an answer without it.
 */
const DEFAULT_LIFETIME_SECONDS = 3600;
const EARLY_SECONDS = 60;

/**
 * The Google account that dislikes go to.
 *
 * The token lasts about an hour, and stays in `sessionStorage` for that time, so a reload in the
 * same tab keeps it. After the hour, the next click that needs YouTube gets a new token first.
 * Google skips the consent screen for an account that already agreed, so its window opens and
 * closes. A read with no click, such as a list after a reload, waits until the user signs in.
 */
export default class AccountService extends Service {
  @service declare errors: ErrorsService;

  @tracked token: string | undefined;
  @tracked signingIn: Promise<void> | undefined;

  /**
   * The sign-in window that is open now.
   */
  #window: Promise<void> | undefined;

  /**
   * A read waits for a sign-in, because the browser opens Google's window only from a click.
   */
  @tracked waitForSignIn: Promise<void> | undefined;

  #signedIn: PromiseWithResolvers<void> | undefined;

  /**
   * When the token stops working, a minute early, so that no call runs with an old token.
   * The timer can run late in a background tab, so `ensureSignedIn` checks the time too.
   */
  #expiresAt = 0;
  #expiry: ReturnType<typeof setTimeout> | undefined;

  get configured() {
    return GOOGLE_CLIENT_ID !== undefined;
  }

  /**
   * Why a control that needs Google is off, for its `@disabled`.
   */
  get notConfigured(): string | undefined {
    return this.configured ? undefined : NOT_CONFIGURED;
  }

  get signedIn() {
    return this.token !== undefined;
  }

  /**
   * A token that still works now. The expiry timer can run late in a background tab.
   */
  get liveToken(): string | undefined {
    return this.token && Date.now() < this.#expiresAt ? this.token : undefined;
  }

  constructor(owner: Owner) {
    super(owner);

    const saved = readSession<SavedToken>(TOKEN_KEY);

    if (saved && saved.expiresAt > Date.now()) this.#keep(saved.token, saved.expiresAt);
  }

  /**
   * Opens Google's sign-in window. Call it from a click, or the browser blocks the window.
   */
  signIn = () => {
    const window = this.#requestToken();
    const closed = () => {
      if (this.#window === window) this.#window = undefined;
    };

    this.#window = window;
    this.signingIn = window;
    window.then(closed, closed);
    this.errors.watch(window);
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

          const lifetime = (response.expires_in ?? DEFAULT_LIFETIME_SECONDS) - EARLY_SECONDS;
          const expiresAt = Date.now() + Math.max(0, lifetime) * 1000;

          this.#keep(response.access_token, expiresAt);
          writeSession(TOKEN_KEY, { token: response.access_token, expiresAt });
          resolve();
        },
        error_callback: (error) =>
          reject(new Error(error.message ?? `Google sign-in stopped (${error.type}).`)),
      });

      client.requestAccessToken({ prompt: "" });
    });
  }

  /**
   * Google refused the token, so it is old.
   */
  #drop() {
    this.token = undefined;
    writeSession(TOKEN_KEY, undefined);
  }

  /**
   * `expiresAt` is a minute early, so that no call runs with an old token.
   */
  #keep(token: string, expiresAt: number) {
    clearTimeout(this.#expiry);
    this.token = token;
    this.#expiresAt = expiresAt;
    this.#expiry = setTimeout(() => (this.token = undefined), expiresAt - Date.now());

    this.#signedIn?.resolve();
    this.#signedIn = undefined;
  }

  willDestroy() {
    super.willDestroy();
    clearTimeout(this.#expiry);
  }

  signOut = () => {
    const token = this.token;

    clearTimeout(this.#expiry);
    this.#drop();

    if (token) void loadGoogleIdentity().then((google) => google.accounts.oauth2.revoke(token));
  };

  /**
   * Call it from a click: without a sign-in, it opens Google's sign-in window,
   * and the browser allows that window only during a click.
   *
   * One click can start several reads, such as the albums, songs and videos of an artist.
   * They share one window.
   */
  async ensureSignedIn() {
    if (this.liveToken) return;

    if (!this.#window) this.signIn();

    await this.#window;
  }

  async search(query: string, kinds: SearchKind[]): Promise<SearchResults> {
    return this.#withToken((token) => search(token, query, kinds));
  }

  async videoDetails(id: string): Promise<VideoDetails | undefined> {
    return this.#withToken((token) => videoDetails(token, id));
  }

  async channelPlaylists(channelId: string, pages?: number): Promise<Found[]> {
    return this.#withToken((token) => channelPlaylists(token, channelId, pages));
  }

  async channelSongs(channelId: string, title?: string): Promise<Found[]> {
    return this.#withToken((token) => channelSongs(token, channelId, title));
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

  async ratingsOf(ids: readonly string[]): Promise<Map<string, Rating>> {
    return this.#withToken((token) => getRatings(token, ids));
  }

  /**
   * Waits for a sign-in when there is no token: from a click, Google's window opens now.
   * Without a click, the read waits until the user clicks "Sign in".
   */
  async playlistSongs(list: string): Promise<Song[]> {
    for (let attempt = 0; ; attempt++) {
      const token = await this.#tokenOrWait();

      try {
        return await playlistSongs(token, list);
      } catch (error) {
        if (!(error instanceof SignInRequired) || attempt > 0) throw error;

        this.#drop();
      }
    }
  }

  /**
   * Song details never wait: without a token, the radio asks oEmbed.
   */
  async videos(ids: string[]): Promise<Video[]> {
    return this.#withToken((token) => videosById(token, ids));
  }

  async #tokenOrWait(): Promise<string> {
    const token = this.liveToken;

    if (token) return token;
    if (!this.configured) throw new Error(`${NOT_CONFIGURED}.`);

    if (navigator.userActivation?.isActive) {
      await this.ensureSignedIn();
    } else {
      if (!this.#signedIn) {
        this.#signedIn = Promise.withResolvers<void>();
        this.waitForSignIn = this.#signedIn.promise;
      }

      await this.#signedIn.promise;
    }

    const signedIn = this.liveToken;

    if (!signedIn) throw new SignInRequired("Sign in to load the songs.");

    return signedIn;
  }

  /**
   * A token that Google refused is old, so the next call asks the user to sign in again.
   */
  async #withToken<T>(call: (token: string) => Promise<T>): Promise<T> {
    const token = this.liveToken;

    if (!token) throw new SignInRequired("Sign in with Google first.");

    try {
      return await call(token);
    } catch (error) {
      if (error instanceof SignInRequired) this.#drop();

      throw error;
    }
  }
}
