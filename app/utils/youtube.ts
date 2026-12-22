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

/**
 * A title without "(Official Video)", "[4K]", "ft. …" and the like.
 */
export function cleanTitle(title: string): string {
  return title
    .replace(/\s*[([][^)\]]*[)\]]/g, "")
    .replace(/\s+(ft|feat)\.?\s.*$/i, "")
    .trim();
}

/**
 * The title without "Artist - " in front, as music videos often have it.
 */
export function songTitleOf(song: Song): string {
  const parts = song.title.split(" - ");

  return parts.length > 1 ? parts.slice(1).join(" - ") : song.title;
}

/**
 * Nightcore is a sped-up, higher-pitched copy of a song. Its uploads say so in the title.
 */
export function isNightcore(title: string): boolean {
  return title.normalize("NFKC").toLocaleLowerCase().includes("nightcore");
}

const TOPIC = /\s+-\s+Topic$/i;

/**
 * "Name - Topic" channels are YouTube's own channels for an artist, with the audio-only
 * song versions. YouTube Music's artist page is this channel.
 */
export function isTopicChannel(channel: string): boolean {
  return TOPIC.test(channel);
}

/**
 * The song version of a song, as opposed to its music video.
 */
export function isSongVersion(song: Song): boolean {
  return isTopicChannel(song.author);
}

/**
 * The artist's name from a channel name, without the suffix of an automatic or label channel:
 *
 *   "Rick Astley - Topic" → Rick Astley
 *   "ModernTalkingVEVO"   → ModernTalking
 */
export function artistNameOf(channel: string): string {
  return channel.replace(TOPIC, "").replace(/VEVO$/i, "");
}

/**
 * The artist of a song. A music video's title often starts with the artist, "Artist - Title", and
 * its channel can be a label's, so the title names the artist then.
 */
export function artistOf(song: Song): string {
  const named = songTitleOf(song) === song.title || isTopicChannel(song.author);

  return (named ? artistNameOf(song.author) : (song.title.split(" - ")[0] as string)).trim();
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
