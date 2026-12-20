/**
 * Downloads the Zoundhub artist list into app/data/zoundhub-artists.json.
 *
 *   pnpm update:zoundhub
 *
 * The file keeps only the fields that the app reads, with one artist per line,
 * so that a change to the list is a short diff.
 */
import { writeFile } from "node:fs/promises";

const SOURCE = "https://zoundhub.com/data/artists-all.json";
const TARGET = new URL("../app/data/zoundhub-artists.json", import.meta.url);

const response = await fetch(SOURCE);

if (!response.ok) {
  throw new Error(`${SOURCE} answered ${response.status}.`);
}

const data = await response.json();
const artists = data.artists
  .map(({ id, slug, name, rating }) => ({ id, slug, name, rating }))
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const updated = data.artists.reduce(
  (latest, artist) => (artist.updated > latest ? artist.updated : latest),
  "",
);

const head = {
  source: SOURCE,
  etag: response.headers.get("etag") ?? undefined,
  updated,
  total: artists.length,
};

const lines = artists.map((artist) => `    ${JSON.stringify(artist)}`);
const json = `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "artists": [\n${lines.join(",\n")}\n  ]\n}\n`;

JSON.parse(json);
await writeFile(TARGET, json);

console.log(`${artists.length} artists, updated ${updated}, in ${TARGET.pathname}`);
