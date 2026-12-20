import { Header } from "nvp.ui/header";
import { Shell } from "nvp.ui/shell";
import { ThemeToggle } from "nvp.ui/theme-toggle";

import { AccountButton } from "#components/account-button.gts";
import { DislikeLog } from "#components/dislike-log.gts";
import { ListSettings } from "#components/list-settings.gts";
import { Player } from "#components/player.gts";
import { Queue } from "#components/queue.gts";
import { StartForm } from "#components/start-form.gts";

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

      <main class="main">
        <div class="play">
          <StartForm />
          <Player />
          <Queue />
        </div>
        <aside class="side">
          <ListSettings />
          <DislikeLog />
        </aside>
      </main>
    </div>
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

    .main {
      display: grid;
      gap: var(--gap-4);
      inline-size: 100%;
      max-inline-size: 80rem;
      box-sizing: border-box;
      margin-inline: auto;
      padding: var(--padding-3);
    }

    .play,
    .side {
      display: grid;
      align-content: start;
      gap: var(--gap-3);
      min-inline-size: 0;
    }

    @media (width >= 60rem) {
      .main {
        grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      }
    }
  </style>
</template>
