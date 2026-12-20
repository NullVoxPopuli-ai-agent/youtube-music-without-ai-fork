const ID = /^[\w-]{11}$/;

/**
 * Finds the video id in what a user pastes:
 *
 * - a bare id, `dQw4w9WgXcQ`
 * - `youtube.com/watch?v=<id>`, also on `m.` and `music.`
 * - `youtube.com/shorts/<id>`, `/embed/<id>`, `/live/<id>`
 * - `youtu.be/<id>`
 */
export function youTubeIdOf(text: string): string | undefined {
  const input = text.trim();

  if (ID.test(input)) return input;

  let url: URL;

  try {
    url = new URL(input.includes("://") ? input : `https://${input}`);
  } catch {
    return undefined;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/");
  let id: string | null | undefined;

  if (host === "youtu.be") {
    id = parts[1];
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id =
      parts[1] === "shorts" || parts[1] === "embed" || parts[1] === "live"
        ? parts[2]
        : url.searchParams.get("v");
  }

  return id && ID.test(id) ? id : undefined;
}

/**
 * The list id of a playlist link, such as the share link of a Discover Mix:
 * `https://music.youtube.com/playlist?list=RDTMAK5uy_…`.
 * A song link with a list plays the song, so only playlist links count.
 */
export function youTubeListOf(text: string): string | undefined {
  let url: URL;

  try {
    const input = text.trim();

    url = new URL(input.includes("://") ? input : `https://${input}`);
  } catch {
    return undefined;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, "");

  if (host !== "youtube.com" || url.pathname !== "/playlist") return undefined;

  const list = url.searchParams.get("list");

  return list && /^[\w-]{10,}$/.test(list) ? list : undefined;
}

/**
 * The radio of a song: the mix that YouTube Music plays after it.
 */
export function mixOf(id: string): string {
  return `RDAMVM${id}`;
}

export interface Song {
  id: string;
  title: string;

  /**
   * The channel name.
   */
  author: string;
  thumbnail: string | undefined;

  /**
   * The channel id, when it is known: from the API, or from oEmbed for a channel with no handle,
   * such as the " - Topic" channel of a song version.
   */
  channelId?: string;
}

interface OEmbed {
  title: string;
  author_name: string;
  author_url?: string;
  thumbnail_url?: string;
}

const songs = new Map<string, Promise<Song | undefined>>();

/**
 * The title and channel of a video, from YouTube's oEmbed endpoint.
 * It needs no API key and allows calls from other sites.
 *
 * `undefined` for a private or deleted video.
 */
export function songOf(id: string): Promise<Song | undefined> {
  let song = songs.get(id);

  if (!song) {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;

    song = fetch(url).then(async (response) => {
      if (!response.ok) return undefined;

      const data = (await response.json()) as OEmbed;

      const channelId = /\/channel\/(UC[\w-]{22})/.exec(data.author_url ?? "")?.[1];

      return {
        id,
        title: data.title,
        author: data.author_name,
        thumbnail: data.thumbnail_url,
        channelId,
      };
    });

    /**
     * A network error can pass, so the next look tries again.
     */
    song.catch(() => songs.delete(id));
    songs.set(id, song);
  }

  return song;
}

let api: Promise<typeof YT> | undefined;

/**
 * Loads the YouTube IFrame Player API once.
 */
export function loadYouTubeApi(): Promise<typeof YT> {
  api ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(YT);
    };

    const script = document.createElement("script");

    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;

    script.onerror = () => {
      api = undefined;
      script.remove();
      reject(new Error("The YouTube player did not load. Check the network connection."));
    };

    document.head.append(script);
  });

  return api;
}

declare global {
  interface Window {
    onYouTubeIframeAPIReady?: () => void;
  }
}

/**
 * Width divided by height, for wide videos and for anything that this cannot tell.
 */
export const WIDE = 16 / 9;

const aspects = new Map<string, Promise<number | undefined>>();

/**
 * The shape of a video, as width divided by height, so that a vertical video gets a tall player.
 *
 * Neither the IFrame API nor oEmbed gives the shape. The `oar2.jpg` thumbnail
 * ("original aspect ratio") has it, but YouTube does not document it.
 * Without it, YouTube sends a 120 × 90 placeholder, and the shape is not known.
 */
export function aspectOf(id: string): Promise<number | undefined> {
  let aspect = aspects.get(id);

  if (!aspect) {
    aspect = new Promise((resolve) => {
      const image = new Image();

      image.onload = () =>
        resolve(image.naturalWidth > 120 ? image.naturalWidth / image.naturalHeight : undefined);
      image.onerror = () => resolve(undefined);
      image.src = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/oar2.jpg`;
    });
    aspects.set(id, aspect);
  }

  return aspect;
}
