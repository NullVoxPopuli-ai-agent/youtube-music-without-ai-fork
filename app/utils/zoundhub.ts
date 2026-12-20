/**
 * The artist list of https://zoundhub.com, through the proxy in `vite.config.mjs`.
 */
export const ZOUNDHUB_URL = "/zoundhub/data/artists-all.json";

/**
 * Compression makes the ETag weak (`W/"…"`), with the same value in the quotes.
 */
export function sameETag(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;

  return a.replace(/^W\//, "") === b.replace(/^W\//, "");
}

/**
 * One artist in the Zoundhub list.
 *
 * `rating` is Zoundhub's own score, from 1 to 5.
 * Zoundhub counts 4 and 5 as "AI flagged".
 */
export interface ZoundhubArtist {
  id: string;
  slug: string;
  name: string;
  rating: number;
}

/**
 * The list on zoundhub.com. Each artist has more fields than the app reads.
 */
export interface ZoundhubList {
  total: number;
  artists: (ZoundhubArtist & { updated: string })[];
}

/**
 * The copy of the list in this repository, from `pnpm update:zoundhub`.
 */
export interface BundledList {
  source: string;
  etag?: string;
  /**
   * The newest change to an artist in the list.
   */
  updated: string;
  total: number;
  artists: ZoundhubArtist[];
}

/**
 * The newest change to an artist in a list from zoundhub.com.
 */
export function updatedOf(list: ZoundhubList): string {
  let latest = "";

  for (const artist of list.artists) {
    if (artist.updated > latest) latest = artist.updated;
  }

  return latest;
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
 * The artist names that a YouTube video can show:
 *
 * - the channel, without the suffix of an automatic or label channel:
 *     "Rick Astley - Topic" → Rick Astley
 *     "ModernTalkingVEVO"   → ModernTalking
 * - the part of the title before " - ", for uploads such as "Artist - Song"
 */
export function artistNamesOf(video: { author: string; title: string }): string[] {
  const channel = video.author.replace(/\s+-\s+Topic$/i, "").replace(/VEVO$/i, "");
  const names = [channel];
  const titleArtist = video.title.split(" - ")[0];

  if (titleArtist && titleArtist !== video.title) names.push(titleArtist);

  return names;
}

/**
 * Finds an artist of the list by any name that a video shows.
 */
export class ArtistIndex {
  #byKey = new Map<string, ZoundhubArtist>();

  constructor(artists: ZoundhubArtist[]) {
    for (const artist of artists) {
      const key = artistKey(artist.name);
      const known = this.#byKey.get(key);

      /**
       * Two artists can have one name. The higher rating decides.
       */
      if (!known || known.rating < artist.rating) this.#byKey.set(key, artist);
    }
  }

  get size() {
    return this.#byKey.size;
  }

  find(video: { author: string; title: string }): ZoundhubArtist | undefined {
    for (const name of artistNamesOf(video)) {
      const artist = this.#byKey.get(artistKey(name));

      if (artist) return artist;
    }

    return undefined;
  }
}

const AI_LABELS: Record<number, string> = {
  5: "Very likely AI",
  4: "Likely AI",
  3: "Maybe AI",
  2: "Unlikely AI",
  1: "Very unlikely AI",
};

/**
 * Zoundhub's rating in words, for people who do not know the scale.
 * Templates cannot narrow an optional rating, so a missing one gives no words.
 */
export function aiLabel(rating: number | undefined): string {
  if (rating === undefined) return "";

  return AI_LABELS[rating] ?? `Zoundhub rating ${rating}`;
}
