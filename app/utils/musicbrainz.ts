import { addCredit, type Credit } from "#utils/credits.ts";
import { cleanTitle } from "#utils/youtube.ts";

const API = "https://musicbrainz.org/ws/2";

/**
 * MusicBrainz allows one call per second from each address, and answers 503 to more.
 */
const GAP_MS = 1100;
const RETRIES = 1;

/**
 * A busy MusicBrainz can keep a request open for minutes. A quick "busy" is better than a long wait.
 */
const TIMEOUT_MS = 8000;

let last: Promise<unknown> = Promise.resolve();

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One call at a time, a second apart. A 503 tries again after the next gap.
 */
function getJson<T>(path: string): Promise<T> {
  const call = last.then(async () => {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(`${API}/${path}`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch((error: unknown) => {
        throw new Error(
          error instanceof DOMException && error.name === "TimeoutError"
            ? "MusicBrainz is busy. Try again later."
            : "MusicBrainz did not answer. Check the network connection.",
        );
      });

      if (response.ok) return (await response.json()) as T;

      if (response.status === 503 && attempt >= RETRIES) {
        throw new Error("MusicBrainz is busy. Try again later.");
      }

      if (response.status !== 503) {
        throw new Error(`MusicBrainz did not answer (${response.status}).`);
      }

      await wait(GAP_MS * 2);
    }
  });

  last = call.catch(() => undefined).then(() => wait(GAP_MS));

  return call;
}

interface ApiRecording {
  id: string;
  title: string;
  score?: number;
  disambiguation?: string;
  "first-release-date"?: string;
  isrcs?: string[];
  relations?: ApiRelation[];
}

interface ApiRelation {
  "target-type": string;
  type: string;
  attributes?: string[];
  artist?: { name: string };
  work?: { id: string; title: string; relations?: ApiRelation[] };
}

export interface RecordingCredits {
  id: string;
  url: string;
  title: string;
  /**
   * The first release of the recording, as `2013-05-17`, `2013-05`, or `2013`.
   */
  firstReleased?: string;
  isrcs: string[];
  credits: Credit[];
}

/**
 * A text in quotes for a MusicBrainz search, which uses the Lucene syntax.
 */
function quoted(text: string): string {
  return `"${text.replace(/["\\]/g, "\\$&")}"`;
}

function titleKey(title: string): string {
  return title.trim().toLocaleLowerCase();
}

/**
 * Of the recordings with the title, the original: one with no note such as "Dolby Atmos",
 * and then the first one released. The whole title counts first, so "Get Lucky (Radio Edit)"
 * finds the radio edit. Then the title without "(feat. …)" and the like, but a recording with
 * such a part in its own title, such as "Get Lucky (DMC Hotmix)", is another version.
 */
function pick(recordings: ApiRecording[], title: string): ApiRecording | undefined {
  const whole = recordings.filter((recording) => titleKey(recording.title) === titleKey(title));
  const clean = titleKey(cleanTitle(title));
  const same = whole.length
    ? whole
    : recordings.filter((recording) => titleKey(recording.title) === clean);

  same.sort(
    (a, b) =>
      Number(Boolean(a.disambiguation)) - Number(Boolean(b.disambiguation)) ||
      (a["first-release-date"] ?? "9999").localeCompare(b["first-release-date"] ?? "9999") ||
      (b.score ?? 0) - (a.score ?? 0),
  );

  return same[0];
}

async function searchRecordings(query: string): Promise<ApiRecording[]> {
  const params = new URLSearchParams({ query, fmt: "json", limit: "100" });
  const body = await getJson<{ recordings?: ApiRecording[] }>(`recording?${params}`);

  return body.recordings ?? [];
}

/**
 * The recording of a song, by its title and artist, and by its album when it is known.
 * A search with the album that finds nothing tries again without it.
 */
export async function findRecording(
  title: string,
  artist: string,
  album?: string,
): Promise<string | undefined> {
  const query = `recording:${quoted(cleanTitle(title))} AND artist:${quoted(artist)}`;

  if (album) {
    const found = pick(await searchRecordings(`${query} AND release:${quoted(album)}`), title);

    if (found) return found.id;
  }

  return pick(await searchRecordings(query), title)?.id;
}

function capitalized(text: string): string {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1);
}

/**
 * MusicBrainz's relation types, in the words that YouTube uses for the same roles.
 */
const ROLES: Record<string, string> = {
  mix: "Mixing engineer",
  recording: "Recording engineer",
  mastering: "Mastering engineer",
  "sound engineer": "Engineer",
  "audio engineer": "Engineer",
  "instrument arranger": "Arranger",
  "vocal arranger": "Arranger",
};

function rolesOf(relation: ApiRelation): string[] {
  const attributes = relation.attributes ?? [];

  if (relation.type === "instrument" && attributes.length) return attributes.map(capitalized);

  if (relation.type === "vocal") {
    return attributes.length ? attributes.map(capitalized) : ["Vocal"];
  }

  return [ROLES[relation.type] ?? capitalized(relation.type)];
}

/**
 * The people of a recording, and the writers of its song. It costs one call.
 */
export async function recordingCredits(id: string): Promise<RecordingCredits> {
  const inc = "artist-rels+work-rels+work-level-rels+isrcs";
  const recording = await getJson<ApiRecording>(
    `recording/${encodeURIComponent(id)}?inc=${inc}&fmt=json`,
  );
  const credits: Credit[] = [];

  for (const relation of recording.relations ?? []) {
    if (relation.artist) addCredit(credits, relation.artist.name, rolesOf(relation));

    for (const workRelation of relation.work?.relations ?? []) {
      if (workRelation.artist) {
        addCredit(credits, workRelation.artist.name, rolesOf(workRelation));
      }
    }
  }

  return {
    id: recording.id,
    url: `https://musicbrainz.org/recording/${recording.id}`,
    title: recording.title,
    firstReleased: recording["first-release-date"] || undefined,
    isrcs: recording.isrcs ?? [],
    credits,
  };
}
