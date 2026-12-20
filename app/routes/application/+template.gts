import { Header } from "nvp.ui/header";
import { Shell } from "nvp.ui/shell";
import { ThemeToggle } from "nvp.ui/theme-toggle";

import { AccountButton } from "#components/account-button.gts";
import { Player } from "#components/player.gts";
import { Workspace } from "#components/workspace.gts";

<template>
  {{! Shell keeps the theme class on <body> in step with the ThemeToggle. }}
  <Shell>
    <div class="app">
      <Header @position="top">
        <:left>
          <h1 class="name">Radio filter</h1>
        </:left>
        <:right>
          <AccountButton />
          <ThemeToggle />
        </:right>
      </Header>

      <Workspace class="tiles" />
    </div>

    {{! After the tiles, so that its anchor in the Now playing tile is on the page first. }}
    <Player />
  </Shell>

  {{outlet}}

  <style scoped>
    .app {
      display: flex;
      flex-direction: column;
      min-block-size: 100dvh;
    }

    .name {
      margin: 0;
      white-space: nowrap;
      font-size: 1.25rem;
    }

    /**
     * The tiles fill the window, as in a desktop app.
     */
    @media (width >= 60rem) {
      .app {
        block-size: 100dvh;
      }

      .tiles {
        flex: 1;
        min-block-size: 0;
      }
    }
  </style>
</template>
