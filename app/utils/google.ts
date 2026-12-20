/**
 * The OAuth client of this app, from the Google Cloud console.
 * Without it, the app still skips songs, but cannot dislike them.
 */
export const GOOGLE_CLIENT_ID: string | undefined =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || undefined;

/**
 * Rating a video needs the scope to manage the YouTube account.
 */
export const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube";

export interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

export interface TokenClient {
  requestAccessToken(options?: { prompt?: "" | "consent" | "select_account" }): void;
}

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback?: (error: { type: string; message?: string }) => void;
      }): TokenClient;
      revoke(token: string, done?: () => void): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let identity: Promise<GoogleIdentity> | undefined;

/**
 * Loads Google Identity Services once.
 */
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  identity ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");

    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () =>
      window.google ? resolve(window.google) : reject(new Error("Google sign-in did not load."));

    script.onerror = () => {
      identity = undefined;
      script.remove();
      reject(new Error("Google sign-in did not load. Check the network connection."));
    };

    document.head.append(script);
  });

  return identity;
}

export type Rating = "like" | "dislike" | "none";

export class SignInRequired extends Error {}

/**
 * Sets the rating of a video for the signed-in account, with the YouTube Data API.
 * A rating costs 50 of the 10,000 quota units that a project gets each day.
 */
export async function rateVideo(token: string, id: string, rating: Rating): Promise<void> {
  const url = `https://www.googleapis.com/youtube/v3/videos/rate?id=${encodeURIComponent(id)}&rating=${rating}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) throw new SignInRequired("Sign in again to send dislikes.");

  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as
      { error?: { message?: string } } | undefined;

    throw new Error(body?.error?.message ?? `YouTube refused the rating (${response.status}).`);
  }
}

/**
 * The rating of a video by the signed-in account. It costs 1 quota unit.
 */
export async function getRating(token: string, id: string): Promise<Rating> {
  const url = `https://www.googleapis.com/youtube/v3/videos/getRating?id=${encodeURIComponent(id)}`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

  if (response.status === 401) throw new SignInRequired("Sign in again to rate songs.");
  if (!response.ok) throw new Error(`YouTube did not give the rating (${response.status}).`);

  const body = (await response.json()) as { items?: { rating?: string }[] };
  const rating = body.items?.[0]?.rating;

  return rating === "like" || rating === "dislike" ? rating : "none";
}

export interface Playlist {
  id: string;
  title: string;
  count: number;
}

/**
 * The playlists of the signed-in account, up to 50. It costs 1 quota unit.
 */
export async function listPlaylists(token: string): Promise<Playlist[]> {
  const url =
    "https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50";
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

  if (response.status === 401) throw new SignInRequired("Sign in again to see your playlists.");
  if (!response.ok) throw new Error(`YouTube did not give the playlists (${response.status}).`);

  const body = (await response.json()) as {
    items?: { id: string; snippet: { title: string }; contentDetails: { itemCount: number } }[];
  };

  return (body.items ?? []).map((item) => ({
    id: item.id,
    title: item.snippet.title,
    count: item.contentDetails.itemCount,
  }));
}

/**
 * Adds a video to the end of a playlist. It costs 50 quota units.
 */
export async function addToPlaylist(token: string, playlistId: string, videoId: string) {
  const response = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      snippet: { playlistId, resourceId: { kind: "youtube#video", videoId } },
    }),
  });

  if (response.status === 401) throw new SignInRequired("Sign in again to add to a playlist.");

  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as
      { error?: { message?: string } } | undefined;

    throw new Error(body?.error?.message ?? `YouTube did not add the song (${response.status}).`);
  }
}
