/**
 * The artist list of https://zoundhub.com, through the proxy in `vite.config.mjs`.
 */
export const ZOUNDHUB_URL = "/zoundhub/data/artists-all.json";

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

export interface ZoundhubList {
  total: number;
  artists: ZoundhubArtist[];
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
