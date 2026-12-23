import { Header } from "nvp.ui/header";
import { ThemeToggle } from "nvp.ui/theme-toggle";

import { AccountButton } from "#components/account-button.gts";
import { AutoplayToggle } from "#components/autoplay-toggle.gts";
import { ErrorBar } from "#components/error-bar.gts";
import { HeaderMenu } from "#components/header-menu.gts";
import { HeaderNowTitle } from "#components/header-now-title.gts";
import { HeaderSearch } from "#components/header-search.gts";
import { LastSkipped } from "#components/last-skipped.gts";
import { Player } from "#components/player.gts";
import { PlaylistPicker } from "#components/playlist-picker.gts";
import { PolicyGate } from "#components/policy-gate.gts";
import { PrivacyLink } from "#components/privacy-link.gts";
import { SignOutDialog } from "#components/sign-out-dialog.gts";
import { TileToggles } from "#components/tile-toggles.gts";
import { Workspace } from "#components/workspace.gts";

<template>
  <PolicyGate>
    <div class="app">
      <Header @position="auto" class="top">
        <:left>
          <h1 class="name">YT Music (without AI)</h1>
          <HeaderNowTitle class="now-title" />
          <LastSkipped />
        </:left>
        <:right>
          <HeaderSearch />
          <span class="full">
            <TileToggles />
            <AutoplayToggle />
            <PrivacyLink class="privacy" />
          </span>
          <span class="compact">
            <HeaderMenu />
          </span>
          <AccountButton />
          <span class="theme-toggle">
            <ThemeToggle />
          </span>
        </:right>
      </Header>

      <Workspace class="tiles" />
    </div>

    {{! After the tiles, so that its anchor in the Now playing tile is on the page first. }}
    <Player />
    <PlaylistPicker />
    <SignOutDialog />
    <ErrorBar />
  </PolicyGate>

  <style scoped>
    /**
     * The container for the header's "auto" position: on a phone, the header moves to the bottom,
     * where a thumb reaches it.
     */
    .app {
      display: flex;
      flex-direction: column;
      block-size: 100dvh;
      container-type: inline-size;
    }

    /**
     * The tiles fill the window, as in a desktop app.
     */
    .tiles {
      flex: 1;
      min-block-size: 0;
    }

    /**
     * The header buttons, or one ⋮ menu with all of them when the header has no room.
     * The name and the buttons need about 85rem.
     */
    .full {
      display: contents;
    }

    .compact {
      display: none;
    }

    @container (width < 87rem) {
      .full {
        display: none;
      }

      .compact {
        display: contents;
      }
    }

    .privacy {
      align-self: center;
      color: var(--color-muted-text);
      font-size: 0.875rem;
    }

    /**
     * Narrower: the theme switch moves into the ⋮ menu.
     */
    .theme-toggle {
      display: contents;
    }

    @container (width < 45rem) {
      .theme-toggle {
        display: none;
      }
    }

    /**
     * The narrowest: the song that plays takes the place of the name. With no song, the name stays.
     */
    .now-title {
      display: none;
    }

    @container (width < 36rem) {
      .now-title {
        display: flex;
        flex: 1 1 0;
      }

      .name:has(+ .now-title) {
        display: none;
      }
    }

    /**
     * The name gives up room first: it shortens with "…", so the page never scrolls sideways.
     */
    .top :global(.nvp__header__left) {
      flex: 1 1 auto;
      min-inline-size: 0;
    }

    .name {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      margin: 0;
      white-space: nowrap;
      font-size: 1.25rem;
    }

    /**
     * The header text lines up with the tile titles: the space around the tiles plus the space in them.
     */
    .top {
      /**
       * On a phone, the error bar goes above the header.
       */
      anchor-name: --app-header;
      padding-inline: calc(var(--gap-2) + var(--padding-3) + var(--border-width));
    }

    @media (width >= 60rem) {
      /**
       * The buttons keep their room. The text on the left gets what is left, and shortens.
       */
      .top :global(.nvp__header__left) {
        flex: 1 1 auto;
        min-inline-size: 0;
      }

      .top :global(.nvp__header__right) {
        flex: 0 0 auto;
        flex-wrap: nowrap;
      }
    }
  </style>
</template>
