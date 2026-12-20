# YouTube Music without AI

A music radio that skips songs made by AI.

![The app on a computer](docs/screenshots/desktop.png)

## What it does

1. You give it a song that you like.
2. It plays songs like that song, one after another.
3. It skips songs by artists on the [Zoundhub](https://zoundhub.com) list. Zoundhub lists artists that make music with AI.
4. If you sign in with Google, it also gives each skipped song a thumbs down on YouTube.

## How to use it

1. Find a song on [YouTube Music](https://music.youtube.com).
2. Copy the link of the song.
3. Paste the link into the box in "Start a radio".
4. Click "Start".

## The parts of the screen

- Now playing: the song that plays now. It has buttons for thumbs down, back, pause, next and thumbs up. A thumbs down also skips the song.
- Start a radio: the box for the song link.
- Up next: the songs that come next. A red label means that the radio will skip the song.
- Skipped songs: the songs that the radio skipped.
- Stats: how many songs the radio skipped, and the artists that it skipped most.
- Block list: how sure Zoundhub must be before the radio skips an artist.

On a computer, you can drag a box by its title to move it. You can drag the line between two boxes to make one bigger.

<p>
  <img src="docs/screenshots/phone-now-playing.png" alt="Now playing, on a phone" width="300">
  <img src="docs/screenshots/phone-stats.png" alt="Skipped songs and stats, on a phone" width="300">
</p>

## If the radio skips a song that you like

Zoundhub can be wrong.

1. Find the song under "Skipped songs".
2. Click "Undo".

The radio then plays that artist again, and takes the thumbs down back.

## Good to know

- The list of skipped songs and the stats stay in this browser only. Another computer or phone does not see them.
- "Clear list" deletes the skipped songs and the stats.
- The app has its own copy of the Zoundhub list. When the app opens, it looks for a newer list on Zoundhub and uses it if there is one.
- Thumbs up and thumbs down on YouTube work only after somebody sets up Google sign-in. See [CONTRIBUTING.md](CONTRIBUTING.md).

## For developers

Read [CONTRIBUTING.md](CONTRIBUTING.md).
