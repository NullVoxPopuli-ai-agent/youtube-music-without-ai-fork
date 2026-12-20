/**
 * The query params of the app.
 *
 * - `v`: the song that the radio started from
 * - `list`: the playlist or album that plays, in place of a radio from `v`
 * - `minRating`: the lowest Zoundhub rating that the radio skips
 */
export const PARAMS = {
  seed: "v",
  list: "list",
  minRating: "minRating",
} as const;

/**
 * Zoundhub counts ratings 4 and 5 as "AI flagged".
 */
export const DEFAULT_MIN_RATING = 4;
