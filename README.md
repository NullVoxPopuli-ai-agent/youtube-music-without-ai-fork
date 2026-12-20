# YouTube Music without AI

A music radio that skips songs made by AI.

Open it: https://music.nullvoxpopuli-account.workers.dev

| Light                                                                    | Dark                                                                   |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| ![The app on a computer, light mode](docs/screenshots/desktop-light.png) | ![The app on a computer, dark mode](docs/screenshots/desktop-dark.png) |

## What it does

1. You give it a song that you like.
2. It plays songs like that song, one after another.
3. It skips songs by artists on the [Zoundhub](https://zoundhub.com) list. Zoundhub lists artists that make music with AI.
4. You can mark songs that sound like AI, and give songs a thumbs down. The radio skips songs with a thumbs down.

## How to use it

You can search, or paste a link:

1. Find a song on [YouTube Music](https://music.youtube.com).
2. Copy the link of the song.
3. Paste the link into the box in "Start a radio".
4. Click "Start".

## The parts of the screen

- Now playing: the song that plays now. Before a song plays, it says "Nothing is playing". It has a bar that shows the time. Drag the bar to go to another part of the song. The buttons are thumbs down, back, pause, next and thumbs up. A thumbs down also skips the song.
- Start a radio: the box for the song link.
- Up next: the songs that come next. A red label means that the radio will skip the song.

The search box at the top finds artists, albums and songs on YouTube. The results show in a Search box, with a "Play" button on each one. Check or uncheck Artists, Albums and Songs to choose what to look for.

The buttons at the top show more boxes:

- The music library button shows your library: your playlists, the songs you gave a thumbs up, and the artists that you follow.

- The clock button shows the songs that the radio skipped.
- The bar chart button shows how many songs the radio skipped, and the artists that it skipped most.
- The sliders button shows the settings: how sure Zoundhub must be before the radio skips an artist.

On a computer, you can drag a box by its title to move it. You can drag the line between two boxes to make one bigger.

## If a song sounds like AI

Each song in a list has two buttons:

- The flag marks the song as "Suspected AI". The song still plays. The flag is a note for you. For the song that plays now, the flag is the "AI?" button on the top right corner of the video.
- The thumbs down tells YouTube that you do not like the song. The radio then skips it.

The ⋮ button opens a menu with more actions: thumbs up, thumbs down, the flag, "Add to playlist…" and "Open in YouTube Music". The song that plays now has this menu too.

<p>
  <img src="docs/screenshots/phone-now-playing-light.png" alt="Now playing on a phone, light mode" width="200">
  <img src="docs/screenshots/phone-now-playing-dark.png" alt="Now playing on a phone, dark mode" width="200">
  <img src="docs/screenshots/phone-stats-light.png" alt="Skipped songs and stats on a phone, light mode" width="200">
  <img src="docs/screenshots/phone-stats-dark.png" alt="Skipped songs and stats on a phone, dark mode" width="200">
</p>

## If the radio skips a song that you like

Zoundhub can be wrong.

1. Find the song under "Skipped songs".
2. Click "Undo".

The radio then plays that artist again. If you gave the song a thumbs down, Undo takes it back.

## Good to know

- The radio skips songs by itself, but it does not give a thumbs down by itself. Only you do that.
- The skipped songs, the flags and the stats stay in this browser only. Another computer or phone does not see them.
- "Clear list" deletes the skipped songs and the stats.
- The app has its own copy of the Zoundhub list. When the app opens, it looks for a newer list on Zoundhub and uses it if there is one.
- Search, the library, thumbs up and thumbs down work only after somebody sets up Google sign-in. See [CONTRIBUTING.md](CONTRIBUTING.md).

## For developers

Read [CONTRIBUTING.md](CONTRIBUTING.md).
