import { tracked } from "@glimmer/tracking";
import Service from "@ember/service";

import {
  getRating,
  GOOGLE_CLIENT_ID,
  loadGoogleIdentity,
  rateVideo,
  type Rating,
  SignInRequired,
  type TokenResponse,
  YOUTUBE_SCOPE,
} from "#utils/google.ts";

/**
 * The Google account that dislikes go to.
 *
 * The token lives in memory only, for about an hour.
 * After that, the next rating asks the user to sign in again.
 */
export default class AccountService extends Service {
  @tracked token: string | undefined;
  @tracked signingIn: Promise<void> | undefined;

  get configured() {
    return GOOGLE_CLIENT_ID !== undefined;
  }

  get signedIn() {
    return this.token !== undefined;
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

          this.token = response.access_token;
          resolve();
        },
        error_callback: (error) =>
          reject(new Error(error.message ?? `Google sign-in stopped (${error.type}).`)),
      });

      client.requestAccessToken({ prompt: "" });
    });
  }

  signOut = () => {
    const token = this.token;

    this.token = undefined;

    if (token) void loadGoogleIdentity().then((google) => google.accounts.oauth2.revoke(token));
  };

  async rate(id: string, rating: Rating) {
    await this.#withToken((token) => rateVideo(token, id, rating));
  }

  async ratingOf(id: string): Promise<Rating> {
    return this.#withToken((token) => getRating(token, id));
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
