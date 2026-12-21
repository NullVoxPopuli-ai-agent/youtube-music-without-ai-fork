/**
 * - `confirmed`: on a list that people keep by hand
 * - `heuristic`: a program picked the artist from signs such as many releases and few fans
 */
export type Confidence = "confirmed" | "heuristic";

/**
 * An artist of the Ammit list, as the app shows it.
 */
export interface ListedArtist {
  /**
   * The YouTube channel id, or `name:` and the `artistKey` for an artist with no channel id.
   */
  id: string;
  name: string;
  confidence: Confidence;
}

/**
 * One artist in app/data/ammit-artists.json: `[channelId, name, heuristic]`.
 * An empty string is a missing channel id or name.
 */
export type ListEntry = [channelId: string, name: string, heuristic: 0 | 1];

/**
 * app/data/ammit-artists.json, from scripts/ammit-list.mjs.
 */
export interface AmmitList {
  source: string;
  /**
   * The day of the newest change to the list.
   */
  updated: string;
  total: number;
  artists: ListEntry[];
}

/**
 * The form of a name that matching compares.
 *
 * Case, width variants and spaces do not count, so these are all one key:
 *
 *   "Modern Talking"  → moderntalking
 *   "ModernTalking"   → moderntalking
 *   "ＭＯＤＥＲＮ Talking" → moderntalking
 */
export function artistKey(name: string): string {
  return name.normalize("NFKC").toLocaleLowerCase().replace(/\s+/g, "");
}

/**
 * The channel name without the suffix of an automatic or label channel:
 *
 *   "Rick Astley - Topic" → Rick Astley
 *   "ModernTalkingVEVO"   → ModernTalking
 */
function channelName(author: string): string {
  return author.replace(/\s+-\s+Topic$/i, "").replace(/VEVO$/i, "");
}

/**
 * The artist names that a YouTube video can show:
 *
 * - the channel, without the suffix of an automatic or label channel
 * - the part of the title before " - ", for uploads such as "Artist - Song"
 */
export function artistNamesOf(video: { author: string; title: string }): string[] {
  const names = [channelName(video.author)];
  const titleArtist = video.title.split(" - ")[0];

  if (titleArtist && titleArtist !== video.title) names.push(titleArtist);

  return names;
}

export interface Video {
  author: string;
  title: string;
  channelId?: string;
}

/**
 * Finds an artist of the list by the channel of a video, or by a name that the video shows.
 *
 * Ammit matches an artist that a program picked by channel id only:
 * the names of those artists are often handles, such as "@JuliaDem", that can belong to anyone.
 */
export class ArtistIndex {
  #byChannel = new Map<string, ListEntry>();
  #byName = new Map<string, ListEntry>();

  constructor(entries: ListEntry[]) {
    for (const entry of entries) {
      const [channelId, name, heuristic] = entry;

      if (channelId) this.#byChannel.set(channelId, entry);
      if (name && !heuristic) this.#byName.set(artistKey(name), entry);
    }
  }

  find(video: Video): ListedArtist | undefined {
    const byChannel = video.channelId ? this.#byChannel.get(video.channelId) : undefined;

    if (byChannel) return listed(byChannel, video);

    for (const name of artistNamesOf(video)) {
      const entry = this.#byName.get(artistKey(name));

      if (entry) return listed(entry, video);
    }

    return undefined;
  }
}

/**
 * Most artists on the list have a channel id and no name. They show the name of the video's channel.
 */
function listed([channelId, name, heuristic]: ListEntry, video: Video): ListedArtist {
  const shown = name || channelName(video.author);

  return {
    id: channelId || `name:${artistKey(shown)}`,
    name: shown,
    confidence: heuristic ? "heuristic" : "confirmed",
  };
}

const AI_LABELS: Record<Confidence, string> = {
  confirmed: "AI",
  heuristic: "Likely AI",
};

/**
 * Skips saved before the app used the Ammit list have no confidence, so they get no words.
 */
export function aiLabel(confidence: Confidence | undefined): string {
  return confidence ? AI_LABELS[confidence] : "";
}
