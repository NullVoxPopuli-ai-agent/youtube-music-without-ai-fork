# Contributing

## Run it

```sh
pnpm install
pnpm start
```

Open the URL that Vite prints.

## The Ammit list

The app skips artists on the [Ammit](https://github.com/CappyT/ammit) list. Ammit merges lists that people keep, such as Soul Over AI and AiSList, with lists that a program makes, such as the mankidev crawler and the top Zoundhub rating.

[`scripts/ammit-list.mjs`](scripts/ammit-list.mjs) downloads the list into [`app/data/ammit-artists.json`](app/data/ammit-artists.json), with only the fields that the app reads. The file is in git. The same list gives the same file, so the name of the file in the build changes only when the list changes, and browsers keep their copy until then.

Each day, the [Update the artist list](.github/workflows/update-list.yml) workflow runs the script. If the file changed, it pushes the file to `main` and starts CI, which deploys. To get the newest list by hand:

```sh
pnpm update:list
```

## Check your work

1. `pnpm lint`
2. `pnpm test`
3. `pnpm build`

[AGENTS.md](AGENTS.md) has the scripts, the project layout and the conventions.

## Likes and dislikes on YouTube

The thumbs up and thumbs down buttons need an OAuth client of your own. The radio skips songs without one: it never sends a dislike by itself, because each one costs quota. The sign-in runs in the browser, with Google Identity Services, so the app needs no server for it. This takes about 10 minutes, once.

1. Open https://console.cloud.google.com/ and make a project.
2. In "APIs & Services", enable "YouTube Data API v3".
3. In "OAuth consent screen", choose "External", and add your Google account as a test user.
4. In "Credentials", make an "OAuth client ID" of type "Web application".
5. Add `http://localhost:4200` (or the port that you use) and `https://music.nullvoxpopuli.com` to "Authorized JavaScript origins". Add `https://youtube-music-without-ai.pages.dev` too, to sign in on that address.
6. Put the client ID in `.env.local`:

   ```sh
   VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

7. Restart `pnpm start`, then click "Sign in".

The client ID is not a secret. It goes into the build.

The quota belongs to the Google project, so all users of the app share it. [Each day](https://developers.google.com/youtube/v3/determine_quota_cost), a project gets 100 searches (`search.list`), and 10,000 units for all other calls. Each like or dislike costs 50 units, so about 200 a day. Reading the rating of the song that plays costs 1 unit. "Add to playlist…" reads the playlists of the account once for each sign-in (1 unit), and each song that it adds costs 50 units. The YouTube Data API cannot save a song to the YouTube Music library, so that menu item is not available.

Search and the library also use the YouTube Data API, with the same sign-in:

- Search groups its song results by channel: song versions (" - Topic" channels) under Songs, and the others, the music videos, under Videos, which shows only with "Videos" checked. Artists are the " - Topic" channels when there are any, without " - Topic" in their name, and "Play" on an artist starts a radio from one of its songs, because a " - Topic" channel has no uploads list. The API has no filter for " - Topic" channels, so the song search itself is the same.
- Search is music only. Songs are videos in YouTube's Music category (`videoCategoryId=10`), one search. Artists are the channels of those songs, at no extra cost. Albums are a second search, only when Albums is checked, and keep only the playlists that YouTube made for albums (`OLAK5uy_`). A search runs only on submit, not when a checkbox changes.
- Song and Video: a song on an artist's " - Topic" channel is the audio-only version. The Data API does not link the two versions, so the switch searches once and keeps the pair in `localStorage`.
- Home's "Top music videos" is the `mostPopular` chart of the Music category for the browser's country: 1 unit, on click.
- "Play" on an artist plays the `UULF` playlist of its channel: the long videos, without Shorts, which the embedded player does not play. YouTube does not document the `UULF` prefix.
- The library is three tiles. Each one loads when it opens, or after a sign-in: the playlists (1 unit), the liked videos in the Music category (1 unit), and the subscriptions whose channel topics are music (2 units). Lists show only the ratings that this browser knows, with no call. A token lasts about an hour, and music plays without one. After the hour, the next click that needs YouTube gets a new token first. Google does not ask again for consent, so its window opens and closes.

## Deploy

CI (`.github/workflows/ci.yml`) runs lint, the tests and the build on each pull request and each push to `main`. On a push to `main`, after all three pass, it deploys to the Cloudflare Pages project `youtube-music-without-ai`: https://music.nullvoxpopuli.com (also at https://youtube-music-without-ai.pages.dev)

Pages serves `dist`, and sends `index.html` for a URL with no file. No code runs on Cloudflare.

Set these once, in the GitHub settings of the repository, under "Secrets and variables", then "Actions":

| Name                     | Kind   | Value                                                                                                              |
| ------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------ |
| `CLOUDFLARE_API_TOKEN`   | Secret | A Cloudflare API token with the permission Account → Cloudflare Pages → Edit                                       |
| `CLOUDFLARE_ACCOUNT_ID`  | Secret | The id in the dashboard URL: `dash.cloudflare.com/<account id>/…`                                                  |
| `GOOGLE_OAUTH_CLIENT_ID` | Secret | The OAuth client ID. The build gives it to Vite as `VITE_GOOGLE_CLIENT_ID`, and it ends up in the built JavaScript |

To try the Pages build on your computer: `pnpm build && pnpm wrangler pages dev dist`, then open `http://localhost:8788`. The YouTube player does not play on `127.0.0.1`.

## The queue

The app keeps its own queue, and gives the visible player one song at a time (`loadVideoById`).

- Albums and playlists come from the Data API (`playlistItems.list`, 1 unit for each 50 songs), with their song details. The app has no API key, because a key in the browser is public. So these reads use the sign-in token. Without a token, a click opens Google's window. A read with no click, such as a list after a reload, waits, and Up next shows "Sign in".
- The token stays in `sessionStorage` until it runs out, about an hour, so a reload in the same tab keeps the sign-in.
- Song details and the shape of each video come from `videos.list` (`snippet,player,status`), 50 songs to a call of 1 unit. The shape is `player.embedWidth` divided by `player.embedHeight`.
- The Data API cannot read mixes (`RD…`). A second, hidden player (`app/utils/list-reader.ts`) reads those, and never plays.
- Without a sign-in, oEmbed gives the song details, with no shape.

- A radio from a song plays that song first, then YouTube's mix for it (`RDAMVM<id>`). YouTube's mix of a song does not start with that song.
- Before a song loads, the radio looks up its title and channel with oEmbed, and skips it if the artist is blocked. A row of blocked songs goes by without any of them loading.
- Lookups run a few at a time, the next songs first.
- The URL names the song that plays (`?v=`, and `list` in an album or a playlist), with `replaceWith`, so the browser history gets no entry for each song. The song's time goes to `localStorage` each second, so a reload on that URL goes on from there.
- "Songs only": a song on an artist's " - Topic" channel is a song version, and anything else is a video. The radio passes over videos while song versions are left in the queue, and plays the first video only when none are left. A radio from a video starts from its song version when the browser already knows it, because YouTube's mix of a song version is mostly song versions (29 of 50 in a test), and the mix of a video almost only videos (1 of 50). Without a known song version, the video that the user picked plays. A search for the song version uses one of the 100 searches of the day, so it runs only from a click: the Song button, "Go to album" or "Song credits".
- Search often finds an artist's music videos and few song versions. Then "Find more songs" gets the songs of the first artist's " - Topic" channel, for up to two searches, so it runs only from a click. YouTube's API search does not return the album lists that YouTube makes (`OLAK5uy_`), so they cannot help here.
- An artist's " - Topic" channel: a song version tells it through oEmbed for free. Otherwise one channel search finds it by name (`<name> - Topic`), and `localStorage` keeps it for each artist.
- Such a channel has no uploads list, so its songs come from a search in the channel (`channelId`, most viewed first). Its albums are its playlists (1 unit). If the channel search finds no songs, the hidden player reads the songs of the first albums.
- The Artist tile also lists the music videos of the artist's own channel (`UULF` list, read by the hidden player). The artist mix lists (`RDEM…`) do not play in the embedded player.
- The hidden player for lists makes a new player for each read, and removes it when it has the songs, so the answer of one read cannot be taken for another.
- Go to album: a song version names its album in its description (`videos.list`, 1 unit), and the album is the playlist of its channel with that title (1 unit for each 50 playlists). For a music video, MusicBrainz names the releases of the song and the artist's YouTube Music channel, and the album is a playlist of that channel, with no search. If MusicBrainz is busy or has no match, YouTube searches find the song version: in all music, then in the artist's " - Topic" channel, up to 4 searches. `localStorage` keeps the album of the last 200 songs, and a miss for a day.
- A playlist link (`/playlist?list=…`), such as the share link of a personal Discover Mix, plays through the hidden player, and stays under "Your mixes" on Home. The Data API cannot read personal mixes.
- Everything starts from a click or a player event. No template, getter or modifier starts a fetch or a timer. The time display follows a timer that the "playing" event starts.

## How it decides

- The player is the YouTube IFrame embed, with a YouTube mix (`list=RDAMVM<id>`) of the song that you start from. At the end of a mix, a new mix starts from the last song that played.
- Each song in the mix is looked up with YouTube's oEmbed endpoint for its title and channel.
- A song matches when its channel id is on the list. oEmbed gives the channel id of a " - Topic" channel, which most AI artists have.
- Without a channel id match, the channel name (without " - Topic" or "VEVO") or the part of the title before " - " must equal an artist name on the list. Case and spaces do not count. Only the artists that people listed match by name. Ammit does the same: the names of the artists that a program picked are often handles, which can belong to anyone.
- The default skips all artists on the list. To skip only the artists that people listed, set `?confirmedOnly=1`. The Settings tile changes it.
- The radio also skips songs with "nightcore" anywhere in the title, in any case. It is on by default, and the Settings tile turns it off (`radio-filter/ban-nightcore` in `localStorage`). Only the title of the song counts, not the name of the channel, the album or the playlist.
- The radio also skips songs that the user gave a thumbs down. This browser keeps those ratings, so the radio skips them after a reload too.
- A "suspected AI" flag changes nothing in the radio. It is a note in the lists.
- The radio also skips videos that are [Made for Kids](https://developers.google.com/youtube/data/guides/made_for_kids_status), because YouTube asks apps to check this before a video plays, and to turn off tracking for those videos. `status` comes in the same `videos.list` call as the song details. That call needs a sign-in, so without one these videos play. The hidden player for mixes does not check. The Settings tile can turn the skip off; the history still leaves these videos out.
- Undo stops the skips for that artist, and takes back a thumbs down of that song.
- The skipped songs, the history of played songs, the ratings, the flags, the Song/Video pairs, the Undo list, the shown tiles and the tile layout are in `localStorage`.
- YouTube lets an app keep its data for [30 days](https://developers.google.com/youtube/terms/developer-policies#e.-handling-youtube-data-and-content). `localStorage` has no expiry, so each item from YouTube has the time that it was saved, and the app deletes older items when it opens (`app/utils/fresh-storage.ts`). Ratings renew: each rating call for a song that plays also asks for the 49 oldest ones, for the same 1 unit. The flags have no time, because they are notes of the user.
- Sign out deletes this data (`app/services/local-data.ts`). A new key with data about songs goes there, in `SignOutDialog`, and in the privacy policy.

## Colors

[`app/styles/app.css`](app/styles/app.css) sets YouTube colors and the Roboto font on top of the nvp.ui variables.

## Layout

- On a wide screen, the tiles are an nvp.ui `TileTree`. The layout is saved under `radio-filter/layout-5`. A tile that opens splits the tile that last had the focus, as in the nvp.ui demos.
- Now playing always shows. Home and Up next show on the first visit. The header shows and hides every other tile, and a search opens the Search tile.
- On a narrow screen, the tiles stack in one column.
- An error of a click, such as a sign-in or a thumbs up, goes to the `errors` service (`errors.watch(promise)`). `ErrorBar` shows it over the tiles, so it moves nothing. An error of a tile's own content shows in that tile.
- The player box takes the shape of the video, so a vertical video gets a tall box, up to 60% of the screen height. The shape comes from `videos.list` (`player.embedWidth` and `player.embedHeight`), because the IFrame API and oEmbed do not give it. Without a sign-in, a song version gets a square box, because its video is its square cover, and anything else gets 16:9.
- The tiles move their content in the page, and an iframe that moves loads again. So the YouTube player is outside the tiles, and CSS anchor positioning puts it over the screen of the Now playing tile (`anchor-name: --radio-screen`).

## Screenshots

The screenshots in `docs/screenshots` come from the real app at 1440 × 900 and 390 × 844, each in light mode and in dark mode.
