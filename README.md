# radio-filter

A personal YouTube Music radio. It plays a YouTube mix in YouTube's embedded player and skips each song by an artist on the [Zoundhub](https://zoundhub.com) list. When you sign in with Google, each skipped song also gets a dislike on your YouTube account.

## Run it

```sh
pnpm install
pnpm start
```

Open the URL that Vite prints, paste a song link from YouTube or YouTube Music, and click Start.

The app gets the Zoundhub list through the Vite server (`/zoundhub`), because zoundhub.com does not allow calls from other sites. Use `pnpm start` or `pnpm build && pnpm preview`. A plain static host cannot serve the list.

## Dislikes on YouTube

Dislikes need an OAuth client of your own. This takes about 10 minutes, once.

1. Open https://console.cloud.google.com/ and make a project.
2. In "APIs & Services", enable "YouTube Data API v3".
3. In "OAuth consent screen", choose "External", and add your Google account as a test user.
4. In "Credentials", make an "OAuth client ID" of type "Web application".
5. Add `http://localhost:4200` (or the port you use) to "Authorized JavaScript origins".
6. Put the client ID in `.env.local`:

   ```sh
   VITE_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   ```

7. Restart `pnpm start`, then click "Sign in".

Each dislike costs 50 of the 10,000 quota units that the project gets each day, so about 200 dislikes a day. The sign-in lasts about an hour. Skipped songs wait in the list as "Not sent" until you sign in again.

## How it decides

- Each song in the mix is looked up with YouTube's oEmbed endpoint for its title and channel.
- The channel name (without " - Topic" or "VEVO") or the part of the title before " - " must equal an artist name on the list. Case and spaces do not count.
- The default skips artists that Zoundhub rates 4 or 5, which Zoundhub calls "AI flagged". Change it in "Skip artists rated". The setting is in the URL (`?minRating=3`).
- Undo takes the dislike back and stops the skips for that artist. The app keeps the skipped songs and the Undo list in this browser.

<!-- ember.nvp:start -->

## Development

See [AGENTS.md](./AGENTS.md) for the scripts, the project layout and the conventions.
<!-- ember.nvp:end -->
