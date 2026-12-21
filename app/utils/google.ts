import type { Song } from "#utils/youtube.ts";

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
  thumbnail: string | undefined;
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
    items?: {
      id: string;
      snippet: {
        title: string;
        thumbnails?: { medium?: { url: string }; default?: { url: string } };
      };
      contentDetails: { itemCount: number };
    }[];
  };

  return (body.items ?? []).map((item) => ({
    id: item.id,
    title: item.snippet.title,
    count: item.contentDetails.itemCount,
    thumbnail: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url,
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

export type SearchKind = "artist" | "album" | "track";

/**
 * One result of a search, or one item of the library.
 *
 * - `track`: a video, by its id
 * - `album`: a playlist that YouTube made for an album (its id starts with `OLAK5uy_`)
 * - `playlist`: any other playlist
 * - `artist`: a channel
 */
export interface Found {
  kind: SearchKind | "playlist";
  id: string;
  title: string;
  channel: string;
  /**
   * The channel of an artist, for the playlist of its uploads.
   */
  channelId: string;
  thumbnail: string | undefined;
  /**
   * For an artist from a search: one of its songs, to start a radio from.
   */
  seed?: string;
}

interface ApiItem {
  id: string | { kind: string; videoId?: string; playlistId?: string; channelId?: string };
  snippet: {
    title: string;
    channelTitle: string;
    channelId: string;
    categoryId?: string;
    resourceId?: { channelId?: string };
    thumbnails?: { default?: { url: string }; medium?: { url: string } };
  };
}

function foundOf(item: ApiItem): Found | undefined {
  const { snippet } = item;
  const base = {
    title: snippet.title,
    channel: snippet.channelTitle,
    channelId: snippet.channelId,
    thumbnail: snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.default?.url,
  };

  if (typeof item.id === "string") return { ...base, kind: "track", id: item.id };
  if (item.id.videoId) return { ...base, kind: "track", id: item.id.videoId };

  if (item.id.channelId) {
    return { ...base, kind: "artist", id: item.id.channelId, channelId: item.id.channelId };
  }

  if (item.id.playlistId) {
    const album = item.id.playlistId.startsWith("OLAK5uy_");

    return { ...base, kind: album ? "album" : "playlist", id: item.id.playlistId };
  }

  return undefined;
}

async function getJson<T>(token: string, url: string, what: string): Promise<T> {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

  if (response.status === 401) throw new SignInRequired(`Sign in again to see ${what}.`);

  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as
      { error?: { message?: string } } | undefined;

    throw new Error(body?.error?.message ?? `YouTube did not give ${what} (${response.status}).`);
  }

  return (await response.json()) as T;
}

/**
 * YouTube's category for music videos and songs.
 */
const MUSIC_CATEGORY = "10";

export interface SearchResults {
  songs: Found[];
  albums: Found[];
  artists: Found[];
  /**
   * Song versions of the first artist, by id, when the search found few.
   */
  albumSongs?: string[];
}

/**
 * The channel of a song, as an artist: "Name - Topic" and "NameVEVO" are channels of the artist "Name".
 */
function artistOfSong(song: Found): Found {
  return {
    kind: "artist",
    id: song.channelId,
    channelId: song.channelId,
    title: song.channel.replace(/\s+-\s+Topic$/i, "").replace(/VEVO$/i, ""),
    channel: song.channel,
    thumbnail: undefined,
    seed: song.id,
  };
}

/**
 * Music only:
 *
 * - Songs are videos in YouTube's Music category. One call, 100 quota units.
 * - Artists are the channels of those songs, so they cost nothing more.
 * - Albums are the playlists that YouTube made for albums (`OLAK5uy_`). Another 100 units,
 *   only when the user looks for albums.
 */
export async function search(
  token: string,
  query: string,
  kinds: SearchKind[],
): Promise<SearchResults> {
  const wantsSongs = kinds.includes("track") || kinds.includes("artist");
  const songs = wantsSongs
    ? await searchItems(token, { q: query, type: "video", videoCategoryId: MUSIC_CATEGORY })
    : [];
  const albums = kinds.includes("album")
    ? (await searchItems(token, { q: query, type: "playlist" })).filter(
        (found) => found.kind === "album",
      )
    : [];
  /**
   * One artist for each name: "Name - Topic" and the channel "Name" are the same artist.
   * The " - Topic" channel wins: it is the artist of YouTube Music, with the song versions.
   */
  const artists = new Map<string, Found>();

  for (const song of songs) {
    const artist = artistOfSong(song);
    const key = artist.title.toLocaleLowerCase();
    const known = artists.get(key);

    if (!known || (!/\s-\sTopic$/i.test(known.channel) && /\s-\sTopic$/i.test(song.channel))) {
      artists.set(key, artist);
    }
  }

  return {
    songs: kinds.includes("track") ? songs : [],
    albums,
    artists: kinds.includes("artist") ? Array.from(artists.values()) : [],
  };
}

/**
 * Music videos and songs for a text. It costs 100 quota units.
 */
export function searchMusic(token: string, query: string): Promise<Found[]> {
  return searchItems(token, { q: query, type: "video", videoCategoryId: MUSIC_CATEGORY });
}

export async function searchItems(token: string, query: Record<string, string>): Promise<Found[]> {
  const params = new URLSearchParams({ part: "snippet", maxResults: "25", ...query });
  const body = await getJson<{ items?: ApiItem[] }>(
    token,
    `https://www.googleapis.com/youtube/v3/search?${params}`,
    "the search results",
  );

  return (body.items ?? []).flatMap((item) => foundOf(searchSnippet(item)) ?? []);
}

/**
 * Only search.list escapes HTML in its titles ("Sun &amp; Moon"). The other calls give plain text.
 */
function searchSnippet(item: ApiItem): ApiItem {
  return {
    ...item,
    snippet: {
      ...item.snippet,
      title: textOf(item.snippet.title),
      channelTitle: textOf(item.snippet.channelTitle),
    },
  };
}

/**
 * The text of escaped HTML. DOMParser makes an inert document: no script runs, and nothing loads.
 * The text is rendered as text, so it needs no sanitizer.
 */
export function textOf(html: string): string {
  if (!html.includes("&")) return html;

  return new DOMParser().parseFromString(html, "text/html").documentElement.textContent ?? html;
}

/**
 * The songs that the account gave a thumbs up, up to 50, without the videos that are not music.
 * It costs 1 quota unit.
 */
export async function likedSongs(token: string): Promise<Found[]> {
  const body = await getJson<{ items?: ApiItem[] }>(
    token,
    "https://www.googleapis.com/youtube/v3/videos?part=snippet&myRating=like&maxResults=50",
    "your liked songs",
  );

  return (body.items ?? [])
    .filter((item) => item.snippet.categoryId === MUSIC_CATEGORY)
    .flatMap((item) => foundOf(item) ?? []);
}

/**
 * The music channels that the account follows, from its first 50 subscriptions. It costs 2 quota units.
 */
export async function followedArtists(token: string): Promise<Found[]> {
  const body = await getJson<{ items?: ApiItem[] }>(
    token,
    "https://www.googleapis.com/youtube/v3/subscriptions?part=snippet&mine=true&maxResults=50&order=alphabetical",
    "the artists that you follow",
  );

  const channels = (body.items ?? []).flatMap((item) => {
    const channelId = item.snippet.resourceId?.channelId;

    if (!channelId) return [];

    return [
      {
        kind: "artist" as const,
        id: channelId,
        channelId,
        title: item.snippet.title,
        channel: item.snippet.title,
        thumbnail: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url,
      },
    ];
  });

  if (channels.length === 0) return channels;

  const music = await musicChannels(
    token,
    channels.map((channel) => channel.channelId),
  );

  return channels.filter((channel) => music.has(channel.channelId));
}

/**
 * The channels that YouTube files under music: one of their topics is a kind of music,
 * such as "Rock_music" or "Hip_hop_music". It costs 1 quota unit for up to 50 channels.
 */
async function musicChannels(token: string, ids: string[]): Promise<Set<string>> {
  const params = new URLSearchParams({ part: "topicDetails", id: ids.join(","), maxResults: "50" });
  const body = await getJson<{
    items?: { id: string; topicDetails?: { topicCategories?: string[] } }[];
  }>(token, `https://www.googleapis.com/youtube/v3/channels?${params}`, "the artists");

  return new Set(
    (body.items ?? [])
      .filter((item) =>
        (item.topicDetails?.topicCategories ?? []).some((topic) => /music/i.test(topic)),
      )
      .map((item) => item.id),
  );
}

/**
 * The playlist of the long videos of a channel: its id with `UULF` in place of `UC`.
 * The playlist of all uploads (`UU`) starts with Shorts, which the embedded player does not play.
 * YouTube does not document these prefixes.
 */
export function uploadsOf(channelId: string): string {
  return channelId.startsWith("UC") ? `UULF${channelId.slice(2)}` : channelId;
}

/**
 * A song from a search or the library, in the shape of the radio's songs.
 */
export function songFromFound(found: Found): Song {
  return {
    id: found.id,
    title: found.title,
    author: found.channel,
    thumbnail: found.thumbnail,
    channelId: found.channelId || undefined,
  };
}

export interface VideoDetails {
  channelId: string;
  channelTitle: string;
  description: string;
}

/**
 * The channel and description of a video. It costs 1 quota unit.
 */
export async function videoDetails(token: string, id: string): Promise<VideoDetails | undefined> {
  const body = await getJson<{
    items?: { snippet: { channelId: string; channelTitle: string; description?: string } }[];
  }>(
    token,
    `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${encodeURIComponent(id)}`,
    "the song",
  );
  const snippet = body.items?.[0]?.snippet;

  return snippet
    ? {
        channelId: snippet.channelId,
        channelTitle: snippet.channelTitle,
        description: snippet.description ?? "",
      }
    : undefined;
}

/**
 * The playlists of a channel. For an artist's " - Topic" channel, these are its albums and singles.
 * It costs 1 quota unit.
 */
export async function channelPlaylists(token: string, channelId: string): Promise<Found[]> {
  const params = new URLSearchParams({ part: "snippet", channelId, maxResults: "50" });
  const body = await getJson<{
    items?: {
      id: string;
      snippet: ApiItem["snippet"];
    }[];
  }>(token, `https://www.googleapis.com/youtube/v3/playlists?${params}`, "the albums");

  return (body.items ?? []).flatMap(
    (item) =>
      foundOf({ id: { kind: "youtube#playlist", playlistId: item.id }, snippet: item.snippet }) ??
      [],
  );
}

/**
 * Album lists for a text, kept to the ones that YouTube made (`OLAK5uy_`). It costs 100 quota units.
 * Their channel is the artist's " - Topic" channel, which has the song versions.
 */
export async function searchAlbums(token: string, query: string): Promise<Found[]> {
  return (await searchItems(token, { q: query, type: "playlist" })).filter(
    (found) => found.kind === "album",
  );
}

/**
 * The songs of a channel, most viewed first. For an artist's " - Topic" channel, these are its
 * song versions. Such a channel has no uploads list, so a search in the channel finds them.
 * It costs 100 quota units.
 */
export function channelSongs(token: string, channelId: string): Promise<Found[]> {
  return searchItems(token, { channelId, type: "video", order: "viewCount", maxResults: "50" });
}

/**
 * The " - Topic" channel of an artist, by name. It costs 100 quota units.
 */
export async function findTopicChannel(token: string, name: string): Promise<string | undefined> {
  const found = await searchItems(token, { q: `${name} - Topic`, type: "channel" });
  const wanted = `${name} - Topic`.toLocaleLowerCase();

  return found.find((channel) => channel.title.toLocaleLowerCase() === wanted)?.channelId;
}

/**
 * The album of a song version, from its description:
 *
 *   Provided to YouTube by …
 *
 *   Song · Artist
 *
 *   Album
 *
 *   ℗ …
 */
export function albumOfDescription(description: string): string | undefined {
  const paragraphs = description.split(/\n\s*\n/).map((paragraph) => paragraph.trim());
  const at = paragraphs.findIndex((paragraph) => paragraph.includes(" · "));
  const album = at >= 0 ? paragraphs[at + 1] : undefined;

  return album && !album.startsWith("℗") && !album.includes("\n") ? album : undefined;
}

/**
 * The most popular music videos in a country, from YouTube's chart. It costs 1 quota unit.
 */
export async function topMusic(token: string, regionCode: string): Promise<Found[]> {
  const params = new URLSearchParams({
    part: "snippet",
    chart: "mostPopular",
    videoCategoryId: MUSIC_CATEGORY,
    regionCode,
    maxResults: "24",
  });
  const body = await getJson<{ items?: ApiItem[] }>(
    token,
    `https://www.googleapis.com/youtube/v3/videos?${params}`,
    "the top music videos",
  );

  return (body.items ?? []).flatMap((item) => foundOf(item) ?? []);
}

/**
 * A browser API key for the public reads, from the Google Cloud console.
 * Restrict it to this site's addresses and to the YouTube Data API. It is not a secret.
 * With it, lists and song details come from the Data API also without a sign-in.
 */
export const YOUTUBE_API_KEY: string | undefined =
  (import.meta.env.VITE_YOUTUBE_API_KEY as string | undefined) || undefined;

/**
 * How a public read proves who asks: the API key of the app, or the token of a sign-in.
 */
export type Reader = { key: string } | { token: string };

async function readJson<T>(reader: Reader, url: URL, what: string): Promise<T> {
  if ("key" in reader) url.searchParams.set("key", reader.key);

  const response = await fetch(
    url,
    "token" in reader ? { headers: { Authorization: `Bearer ${reader.token}` } } : undefined,
  );

  if (response.status === 401) throw new SignInRequired(`Sign in again to see ${what}.`);

  if (!response.ok) {
    const body = (await response.json().catch(() => undefined)) as
      { error?: { message?: string } } | undefined;

    throw new Error(body?.error?.message ?? `YouTube did not give ${what} (${response.status}).`);
  }

  return (await response.json()) as T;
}

/**
 * A mix, such as `RDAMVM<id>` or a Discover Mix (`RDTMAK5uy_…`). The Data API cannot read these.
 */
export function isMix(list: string): boolean {
  return list.startsWith("RD");
}

/**
 * Enough songs for a long album or a radio, at 1 quota unit for each 50.
 */
const LIST_PAGES = 4;

interface PlaylistItem {
  snippet: {
    title: string;
    resourceId: { videoId?: string };
    videoOwnerChannelTitle?: string;
    videoOwnerChannelId?: string;
    thumbnails?: { default?: { url: string }; medium?: { url: string } };
  };
}

/**
 * The songs of an album or a playlist, in order, up to 200. It costs 1 quota unit for each 50.
 * A private or deleted video has no owner, and does not play, so it is not in the list.
 */
export async function playlistSongs(reader: Reader, list: string): Promise<Song[]> {
  const songs: Song[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < LIST_PAGES; page++) {
    const url = new URL("https://www.googleapis.com/youtube/v3/playlistItems");

    url.searchParams.set("part", "snippet");
    url.searchParams.set("playlistId", list);
    url.searchParams.set("maxResults", "50");

    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const body = await readJson<{ items?: PlaylistItem[]; nextPageToken?: string }>(
      reader,
      url,
      "the songs of the list",
    );

    for (const { snippet } of body.items ?? []) {
      const id = snippet.resourceId.videoId;

      if (!id || !snippet.videoOwnerChannelTitle) continue;

      songs.push({
        id,
        title: snippet.title,
        author: snippet.videoOwnerChannelTitle,
        thumbnail: snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.default?.url,
        channelId: snippet.videoOwnerChannelId,
      });
    }

    pageToken = body.nextPageToken;

    if (!pageToken) break;
  }

  return songs;
}

export interface Video {
  song: Song;
  /**
   * Width divided by height, when YouTube knows it.
   */
  aspect: number | undefined;
}

/**
 * The player of a video at this width has the height of the video's shape.
 */
const EMBED_WIDTH = 1000;

/**
 * Up to 50 videos in one call of 1 quota unit: title, channel, and shape.
 * A private or deleted video is not in the answer.
 */
export async function videosById(reader: Reader, ids: readonly string[]): Promise<Video[]> {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");

  url.searchParams.set("part", "snippet,player");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("maxWidth", String(EMBED_WIDTH));
  url.searchParams.set("maxResults", "50");

  const body = await readJson<{
    items?: {
      id: string;
      snippet: ApiItem["snippet"];
      player?: { embedWidth?: string | number; embedHeight?: string | number };
    }[];
  }>(reader, url, "the songs");

  return (body.items ?? []).map((item) => {
    const width = Number(item.player?.embedWidth);
    const height = Number(item.player?.embedHeight);

    return {
      song: {
        id: item.id,
        title: item.snippet.title,
        author: item.snippet.channelTitle,
        thumbnail: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url,
        channelId: item.snippet.channelId,
      },
      aspect: width > 0 && height > 0 ? width / height : undefined,
    };
  });
}
