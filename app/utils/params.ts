/**
 * The query params of the app.
 *
 * - `v`: the song that the radio started from
 * - `list`: the playlist or album that plays, in place of a radio from `v`
 * - `confirmedOnly`: `1` when the radio skips only the artists that people listed by hand
 */
export const PARAMS = {
  seed: "v",
  list: "list",
  confirmedOnly: "confirmedOnly",
} as const;
