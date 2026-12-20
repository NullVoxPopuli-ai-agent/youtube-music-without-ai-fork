import { textOf } from "#utils/google.ts";
import { readStored, writeStored } from "#utils/storage.ts";

const DONE_KEY = "radio-filter/titles-decoded";

interface Titled {
  title?: string;
  author?: string;
  channel?: string;
}

function decode<T extends Titled>(item: T): T {
  return {
    ...item,
    ...(item.title === undefined ? {} : { title: textOf(item.title) }),
    ...(item.author === undefined ? {} : { author: textOf(item.author) }),
    ...(item.channel === undefined ? {} : { channel: textOf(item.channel) }),
  };
}

function upgrade<T>(key: string, fix: (value: T) => T) {
  const value = readStored<T>(key);

  if (value !== undefined) writeStored(key, fix(value));
}

type WithSong = { song: Titled };

type Saved = { albums?: Titled[]; songs?: Titled[]; videos?: Titled[] };

/**
 * Search titles were saved with HTML entities ("Sun &amp; Moon") before the app decoded them.
 * This decodes the saved lists one time, before the services read them.
 */
export function upgradeStoredTitles() {
  if (readStored<boolean>(DONE_KEY)) return;

  const fixSongs = (entries: WithSong[]) =>
    entries.map((entry) => ({ ...entry, song: decode(entry.song) }));

  upgrade("radio-filter/history", fixSongs);
  upgrade("radio-filter/dislikes", fixSongs);
  upgrade<{ saved?: Saved }[]>("radio-filter/browse-pages", (pages) =>
    pages.map((page) =>
      page.saved
        ? {
            ...page,
            saved: {
              ...page.saved,
              albums: page.saved.albums?.map(decode),
              songs: page.saved.songs?.map(decode),
              videos: page.saved.videos?.map(decode),
            },
          }
        : page,
    ),
  );

  writeStored(DONE_KEY, true);
}
