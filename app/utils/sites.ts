/**
 * The home page of each outside site that the app names.
 * "YouTube Music" comes before "YouTube", so a search for names finds the longer name first.
 */
export const SITES = {
  "YouTube Music": "https://music.youtube.com",
  YouTube: "https://www.youtube.com",
  Google: "https://www.google.com",
  MusicBrainz: "https://musicbrainz.org",
  LRCLIB: "https://lrclib.net",
  ListenBrainz: "https://listenbrainz.org",
  "Cover Art Archive": "https://coverartarchive.org",
  Ammit: "https://github.com/CappyT/ammit",
} as const;

export type SiteName = keyof typeof SITES;

const NAMES = new RegExp(`(${Object.keys(SITES).join("|")})`);

/**
 * A text in parts: plain text, and the names of sites with their home pages.
 */
export function partsOf(text = ""): { text: string; href?: string }[] {
  return text
    .split(NAMES)
    .filter((part) => part !== "")
    .map((part) =>
      part in SITES ? { text: part, href: SITES[part as SiteName] } : { text: part },
    );
}
