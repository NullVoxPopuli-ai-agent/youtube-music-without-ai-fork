# YT Music (without AI)

A music radio that skips songs made by AI.

Open it: https://music.nullvoxpopuli.com

| Light                                                                    | Dark                                                                   |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| ![The app on a computer, light mode](docs/screenshots/desktop-light.png) | ![The app on a computer, dark mode](docs/screenshots/desktop-dark.png) |

## What it does

1. You give it a song that you like.
2. It plays songs like that song, one after another.
3. It skips songs by artists on the [Ammit](https://github.com/CappyT/ammit) list. Ammit lists artists that make music with AI.
4. It skips nightcore: songs with "nightcore" in the title. You can turn this off in Settings.
5. You can mark songs that sound like AI, and give songs a thumbs down. The radio skips songs with a thumbs down.

## How to use it

Start music in one of these ways:

- Type in the search box at the top, then click "Play" on a song.
- On Home, click a song under "Play again", "From your liked songs" or "Top music videos".
- Paste a song link or a playlist link from [YouTube Music](https://music.youtube.com) into the box on Home, then click "Start". A playlist link stays on Home under "Your mixes".

The radio plays that song, then songs like it.

## The parts of the screen

- Now playing: the song that plays now. It has a bar that shows the time. Drag the bar to go to another part of the song. The buttons are thumbs down, back, pause, next, thumbs up and ⋮. A thumbs down also skips the song.
- Song and Video, above the title: "Song" plays the plain audio version, which sometimes sounds better. "Video" plays the music video.
- Home: the box for a song link, and songs to start from.
- Up next: the songs that come next. A red label means that the radio will skip the song.

The buttons at the top show and hide boxes:

- The house: Home.
- The list: Up next.
- The music library: a menu for your Playlists, Liked songs and Artists. Each one is its own box.
- The clock: History, the songs that played in this browser.
- The list with an x: the songs that the radio skipped.
- The bar chart: how many songs the radio skipped, and the artists that it skipped most.
- The sliders: Settings, which artists of the list the radio skips: "AI" only, or also "Likely AI", and whether it skips nightcore.

Two checkboxes at the top:

- "Autoplay": when it is on and the songs run out, the radio keeps playing similar songs. When it is off, the music stops there.
- "Songs only" (on at first): the radio plays song versions, and passes over music videos. When you start from a music video, that video plays. Click "Song" to find its song version. A "Video" label marks music videos in the lists.

## Your Discover Mix

YouTube Music makes a personal "Discover Mix" for you. The app cannot find it by itself, but it can play it from its link:

1. In YouTube Music, open your Discover Mix.
2. Click "Share", then "Copy link".
3. Paste the link into the box on Home, and click "Start".

After that, the mix is on Home under "Your mixes".

Search finds music only: songs, artists and albums. Check or uncheck Songs, Artists and Albums in the Search box to choose what to look for. Songs are song versions only. Check "Videos" to also see music videos, in their own group. When a search finds few songs, click "Find more songs" to get more songs of the first artist.

Click an artist or an album in the search results to open it in its own box. Each artist and each album gets a new box, so you can have many open at once. After a reload, the boxes stay in their places, with the same songs.

When the window is too narrow for all the buttons at the top, they move into a ⋮ menu there. On a narrower window, the light and dark switch moves into that menu too, and on the narrowest, the search box becomes a search button that opens the Search box. On the narrowest, the title of the song that plays also takes the place of the app name.

On a computer, the last skipped song shows at the top left. Click it to see all skipped songs. On a phone, the buttons are at the bottom of the screen.

On a computer, you can drag a box by its title to move it. You can drag the line between two boxes to make one bigger.

## If a song sounds like AI

Each song in a list has a "Play" button and a ⋮ menu. "Play" plays the song now, and then the songs in Up next go on. The menu has:

- "Play", and "Start radio": a new radio of songs like this one, in place of Up next.
- Thumbs up, thumbs down, and "Flag as suspected AI". The flag is a note for you: the song still plays.
- "Add to playlist…", "Go to album" and "Go to artist". "Go to" opens the album or the artist in a box of this app.
- "On YouTube Music": open the song, go to the album or the artist there, or copy the link.
- "On YouTube": open the video, or copy the link.

A thumbs down tells YouTube that you do not like the song, and the radio skips it.

The radio skips AI songs before they load. When many AI songs come one after another, it goes past all of them at once.

<p>
  <img src="docs/screenshots/phone-now-playing-light.png" alt="Now playing on a phone, light mode" width="200">
  <img src="docs/screenshots/phone-now-playing-dark.png" alt="Now playing on a phone, dark mode" width="200">
  <img src="docs/screenshots/phone-stats-light.png" alt="Skipped songs and stats on a phone, light mode" width="200">
  <img src="docs/screenshots/phone-stats-dark.png" alt="Skipped songs and stats on a phone, dark mode" width="200">
</p>

## If the radio skips a song that you like

The list can be wrong.

1. Find the song under "Skipped songs".
2. Click "Undo".

The radio then plays that artist again. If you gave the song a thumbs down, Undo takes it back.

A song skipped as nightcore or as made for kids has no "Undo". To hear nightcore or videos for kids, open Settings and uncheck its box.

## Good to know

- The radio skips songs by itself, but it does not give a thumbs down by itself. Only you do that.
- The skipped songs, the flags and the stats stay in this browser only. Another computer or phone does not see them.
- The [privacy policy](https://music.nullvoxpopuli.com/privacy) says what the app keeps and what it sends to Google. The app asks you to accept it, and the YouTube Terms of Service, before it starts.
- "Clear list" deletes the skipped songs and the stats.
- When you are signed in, the radio skips videos that YouTube marks as made for kids. YouTube has privacy rules for those. Without a sign-in, the app cannot see the mark. To hear these videos, open Settings and uncheck the made-for-kids box. The history never keeps them.
- A song goes to the history after it played for 15 seconds. To remove a song from the history, open its ⋮ menu and choose "Remove from history".
- The history, the skipped songs and the stats go back 30 days, because YouTube does not let apps keep its data for longer.
- "Sign out" asks first, because it also deletes your history, skipped songs, ratings, flags and mixes from this browser. Your settings stay, and nothing changes on YouTube.
- The app has its own copy of the Ammit list. Each day, it gets a newer list if Ammit has one.
- Search, the library, thumbs up and thumbs down work only after somebody sets up Google sign-in. See [CONTRIBUTING.md](CONTRIBUTING.md).

## For developers

Read [CONTRIBUTING.md](CONTRIBUTING.md).
