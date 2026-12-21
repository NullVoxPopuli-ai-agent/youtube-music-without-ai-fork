/**
 * Downloads the Ammit artist list into app/data/ammit-artists.json.
 *
 *   pnpm update:list
 *
 * The file is in git, so its hashed name in the build changes only when the list changes,
 * and browsers keep their copy until then. The "Update the artist list" workflow runs this each day.
 *
 * The output is sorted, with one artist per line, so that the same list gives the same file
 * and a change to the list is a short diff.
 */
import { readFile, writeFile } from "node:fs/promises";

const SOURCE = "https://raw.githubusercontent.com/CappyT/ammit/main/extension/data/blocklist.json";
const TARGET = new URL("../app/data/ammit-artists.json", import.meta.url);

const response = await fetch(SOURCE);

if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}.`);

const data = await response.json();

/**
 * Each artist becomes `[channelId, name, heuristic]`, so that the file is about a quarter of the size.
 * An empty string is a missing channel id or name. `heuristic` is 1 for an artist that a program
 * picked, and 0 for an artist on a list that people keep.
 */
const artists = data.artists
  .filter((artist) => artist.channelId || artist.name)
  .map((artist) => [
    artist.channelId ?? "",
    artist.name?.trim() ?? "",
    artist.confidence === "heuristic" ? 1 : 0,
  ])
  .map((entry) => JSON.stringify(entry))
  .sort();

/**
 * The workflow deploys the new list with no review. A list that lost half of its artists is
 * more likely a mistake or a new format than a real change, and it would let AI songs play.
 */
const { total: before } = JSON.parse(await readFile(TARGET, "utf8"));

if (artists.length < before / 2) {
  throw new Error(`The new list has ${artists.length} artists, and the list in git has ${before}.`);
}

const head = { source: SOURCE, updated: data.updated, total: artists.length };
const json = `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "artists": [\n    ${artists.join(",\n    ")}\n  ]\n}\n`;

JSON.parse(json);
await writeFile(TARGET, json);

console.log(`${artists.length} artists, updated ${data.updated}, in ${TARGET.pathname}`);
