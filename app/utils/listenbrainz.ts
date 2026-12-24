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
  caa_id?: number | null;
  caa_release_mbid?: string | null;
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
  /**
   * The release's front cover on the Cover Art Archive.
   */
  cover?: string;
}

/**
 * The 250 px front cover of a release, when the Cover Art Archive has one.
 */
function coverOf(row: { caa_id?: number | null; caa_release_mbid?: string | null }) {
  return row.caa_id && row.caa_release_mbid
    ? `https://coverartarchive.org/release/${row.caa_release_mbid}/${row.caa_id}-250.jpg`
    : undefined;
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
      cover: coverOf(row),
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

const STATS = "https://api.listenbrainz.org/1/stats/sitewide/recordings";

/**
 * More than a shelf shows, because a song can be in the list once for each of its releases.
 */
const POPULAR_COUNT = 50;

export interface ApiPopular {
  track_name: string;
  artist_name: string;
  release_name?: string | null;
  caa_id?: number | null;
  caa_release_mbid?: string | null;
  listen_count: number;
}

export interface PopularSong {
  title: string;
  artist: string;
  /**
   * The release's front cover on the Cover Art Archive.
   */
  cover?: string;
}

/**
 * The most played songs, each once, as ListenBrainz ranks them.
 */
export function popularIn(rows: readonly ApiPopular[]): PopularSong[] {
  const seen = new Set<string>();
  const songs: PopularSong[] = [];

  for (const row of rows) {
    const key = keyOf(row.track_name, row.artist_name);

    if (seen.has(key)) continue;

    seen.add(key);
    songs.push({
      title: row.track_name,
      artist: row.artist_name,
      cover: coverOf(row),
    });
  }

  return songs;
}

/**
 * The songs that ListenBrainz users played most this week. It needs no key.
 */
export async function popularRecordings(): Promise<PopularSong[]> {
  const params = new URLSearchParams({ range: "week", count: String(POPULAR_COUNT) });
  const response = await fetch(`${STATS}?${params}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => {
    throw new Error("ListenBrainz did not answer. Check the network connection.");
  });

  if (!response.ok) throw new Error(`ListenBrainz did not answer (${response.status}).`);

  const body = (await response.json()) as { payload: { recordings: ApiPopular[] } };

  return popularIn(body.payload.recordings);
}
