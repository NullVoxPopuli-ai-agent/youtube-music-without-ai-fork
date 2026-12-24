const API = "https://labs.api.listenbrainz.org/similar-recordings/json";

/**
 * The data set that ListenBrainz's own pages use: songs that people listened to in the same
 * sessions, over all of ListenBrainz's history.
 */
const ALGORITHM =
  "session_based_days_9000_session_300_contribution_5_threshold_15_limit_50_skip_30";

const TIMEOUT_MS = 15_000;

/**
 * How many similar songs the tile lists.
 */
const LIMIT = 50;

export interface ApiSimilar {
  recording_mbid: string;
  recording_name: string;
  artist_credit_name: string;
  release_name?: string | null;
  score: number;
}

export interface SimilarSong {
  /**
   * The recording on MusicBrainz.
   */
  id: string;
  title: string;
  artist: string;
  album?: string;
}

function keyOf(title: string, artist: string) {
  return `${artist}\n${title}`.normalize("NFKC").toLocaleLowerCase();
}

/**
 * The similar songs, best first. A song with more than one recording shows once,
 * and the seed song does not show at all.
 */
export function similarIn(
  rows: readonly ApiSimilar[],
  seed: { id: string; title: string; artist: string },
): SimilarSong[] {
  const seen = new Set([keyOf(seed.title, seed.artist)]);
  const songs: SimilarSong[] = [];

  for (const row of rows.toSorted((a, b) => b.score - a.score)) {
    const key = keyOf(row.recording_name, row.artist_credit_name);

    if (row.recording_mbid === seed.id || seen.has(key)) continue;

    seen.add(key);
    songs.push({
      id: row.recording_mbid,
      title: row.recording_name,
      artist: row.artist_credit_name,
      album: row.release_name ?? undefined,
    });

    if (songs.length >= LIMIT) break;
  }

  return songs;
}

/**
 * The songs that ListenBrainz users listen to together with a recording. It needs no key.
 */
export async function similarRecordings(seed: {
  id: string;
  title: string;
  artist: string;
}): Promise<SimilarSong[]> {
  const params = new URLSearchParams({ recording_mbids: seed.id, algorithm: ALGORITHM });
  const response = await fetch(`${API}?${params}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw new Error("ListenBrainz did not answer. Check the network connection.");
  });

  if (!response.ok) throw new Error(`ListenBrainz did not answer (${response.status}).`);

  return similarIn((await response.json()) as ApiSimilar[], seed);
}
