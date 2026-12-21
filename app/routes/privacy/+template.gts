import { LinkTo } from "@ember/routing";

import { SiteLink } from "#components/site-link.gts";
import { POLICY_DATE } from "#services/policy.ts";

const GOOGLE_PRIVACY = "https://policies.google.com/privacy";
const GOOGLE_PERMISSIONS = "https://myaccount.google.com/permissions";
const YOUTUBE_TERMS = "https://www.youtube.com/t/terms";
const REPOSITORY = "https://github.com/NullVoxPopuli/youtube-music-without-ai";

<template>
  <main class="policy" data-test-privacy-policy>
    <LinkTo @route="index">Back to the app</LinkTo>

    <h1>Privacy policy</h1>
    <p class="date">Updated {{POLICY_DATE}}</p>

    <p>
      YT Music (without AI) is a radio that plays songs from
      <SiteLink @name="YouTube" />. It has no server of its own. It runs in your browser, and it
      does not send your data to us.
    </p>

    <h2>YouTube API Services</h2>
    <p>
      This app uses YouTube API Services. When you use the app, you agree to the
      <a href={{YOUTUBE_TERMS}} target="_blank" rel="noopener noreferrer">YouTube Terms of Service</a>.
      <SiteLink @name="Google" />
      handles the data that it gets from you under the
      <a href={{GOOGLE_PRIVACY}} target="_blank" rel="noopener noreferrer">Google Privacy Policy</a>.
    </p>

    <h2>What the app keeps on your device</h2>
    <p>
      The app keeps these in the storage of your browser: the songs that you played, skipped, rated,
      or flagged, the artists that you allowed, your settings, and the place in the song that plays.
      They stay on this device. Other devices do not see them.
    </p>
    <p>
      When you sign in, the app keeps the sign-in token in the storage of the tab. The token goes
      away when you close the tab, or after about one hour. The app itself sets no cookies. The
      <SiteLink @name="YouTube" />
      player and
      <SiteLink @name="Google" />
      sign-in can set their own cookies.
    </p>

    <h2>What the app does with your Google account</h2>
    <p>
      Sign-in is optional. After you sign in, the app uses your
      <SiteLink @name="YouTube" />
      account to search, to show your playlists and liked songs, to read and send thumbs up and
      thumbs down, and to add songs to your playlists. The app changes your account only when you
      click to do so. The data goes from your browser to
      <SiteLink @name="Google" />
      and back. Nobody else gets it.
    </p>

    <h2>Who gets your data</h2>
    <p>
      Only
      <SiteLink @name="Google" />
      and
      <SiteLink @name="YouTube" />, as described above. The app has no ads and no analytics, and it
      does not sell or share your data.
    </p>

    <h2>How to remove your data</h2>
    <ul>
      <li>
        To stop the app from using your
        <SiteLink @name="Google" />
        account, remove it on the
        <a href={{GOOGLE_PERMISSIONS}} target="_blank" rel="noopener noreferrer">Google permissions
          page</a>.
      </li>
      <li>To remove the sign-in token, sign out, or close the tab.</li>
      <li>To remove everything else, clear the site data for this site in your browser.</li>
    </ul>

    <h2>Changes and questions</h2>
    <p>
      When this policy changes, the app asks you to accept it again. Ask questions in the
      <a href="{{REPOSITORY}}/issues" target="_blank" rel="noopener noreferrer">issues of the app</a>.
    </p>
  </main>

  <style scoped>
    .policy {
      max-inline-size: 42rem;
      margin: 0 auto;
      padding: var(--padding-4) 1rem;
      line-height: 1.5;
    }

    h1 {
      margin-block: var(--gap-3) 0;
      font-size: 1.75rem;
    }

    h2 {
      margin-block: var(--gap-4) var(--gap-1);
      font-size: 1.125rem;
    }

    .date {
      margin-block-start: 0;
      color: var(--color-muted-text);
    }
  </style>
</template>
