const API = "https://lrclib.net/api";

const TIMEOUT_MS = 10_000;

/**
 * One version of a song's lyrics on LRCLIB, such as the album version or the radio edit.
 */
export interface Lyrics {
  id: number;
  title: string;
  artist: string;
  album: string;
  /**
   * The length of the recording that the lyrics are timed to, in seconds.
   */
  duration: number;
  instrumental: boolean;
  plain?: string;
  /**
   * LRC text: a `[mm:ss.xx]` time in front of each line.
   */
  synced?: string;
}

export interface LyricsLine {
  /**
   * In seconds from the start of the song.
   */
  time: number;
  text: string;
}

interface ApiLyrics {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

/**
 * The versions of a song's lyrics, one for each length, because the versions of the same
 * length are copies from other albums. A version with synced lyrics wins over one without.
 */
function versionsOf(found: ApiLyrics[]): Lyrics[] {
  const byLength = new Map<number, ApiLyrics>();

  for (const item of found) {
    const length = Math.round(item.duration);
    const known = byLength.get(length);

    if (!known || (!known.syncedLyrics && item.syncedLyrics)) byLength.set(length, item);
  }

  return Array.from(byLength.values(), (item) => ({
    id: item.id,
    title: item.trackName,
    artist: item.artistName,
    album: item.albumName,
    duration: item.duration,
    instrumental: item.instrumental,
    plain: item.plainLyrics ?? undefined,
    synced: item.syncedLyrics ?? undefined,
  }));
}

/**
 * The lyrics of a song on LRCLIB, by its title and artist. It needs no key.
 */
export async function searchLyrics(title: string, artist: string): Promise<Lyrics[]> {
  const params = new URLSearchParams({ track_name: title, artist_name: artist });
  const response = await fetch(`${API}/search?${params}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw new Error("LRCLIB did not answer. Check the network connection.");
  });

  if (!response.ok) throw new Error(`LRCLIB did not answer (${response.status}).`);

  return versionsOf((await response.json()) as ApiLyrics[]);
}

/**
 * The version for a recording of this length, or the closest one. Without a length,
 * the first version with synced lyrics, as LRCLIB ranks them.
 */
export function pickLyrics(versions: readonly Lyrics[], duration?: number): Lyrics | undefined {
  if (duration) {
    return versions.reduce<Lyrics | undefined>(
      (best, version) =>
        !best || Math.abs(version.duration - duration) < Math.abs(best.duration - duration)
          ? version
          : best,
      undefined,
    );
  }

  return versions.find((version) => version.synced) ?? versions[0];
}

const TIME = /\[(\d+):(\d+(?:\.\d+)?)\]/g;

/**
 * The timed lines of LRC text, in time order. A line can have more than one time, when
 * it repeats. Lines without a time, such as `[ar: Artist]`, are left out.
 */
export function linesOf(synced: string): LyricsLine[] {
  const lines: LyricsLine[] = [];

  for (const line of synced.split("\n")) {
    const times = Array.from(line.matchAll(TIME));
    const text = line.replace(TIME, "").trim();

    for (const [, minutes, seconds] of times) {
      lines.push({ time: Number(minutes) * 60 + Number(seconds), text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

/**
 * The index of the line that is sung at this time: the last line that started. -1 before the first.
 */
export function lineAt(lines: readonly LyricsLine[], time: number): number {
  let at = -1;

  for (const [index, line] of lines.entries()) {
    if (line.time > time) break;

    at = index;
  }

  return at;
}
