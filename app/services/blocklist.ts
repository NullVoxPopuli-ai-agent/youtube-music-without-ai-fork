import { trackedSet } from "@ember/reactive/collections";
import Service, { service } from "@ember/service";

import { getPromiseState } from "reactiveweb/get-promise-state";

import listUrl from "#app/data/ammit-artists.json?url";
import {
  type AmmitList,
  ArtistIndex,
  artistKey,
  type ListedArtist,
  type Video,
} from "#utils/ammit.ts";
import { PARAMS } from "#utils/params.ts";
import { readStored, writeStored } from "#utils/storage.ts";

import type UrlStateService from "#services/url-state.ts";

const ALLOWED_KEY = "radio-filter/allowed-artists";

export interface LoadedList {
  total: number;
  index: ArtistIndex;
  /**
   * The day of the newest change to the list.
   */
  updated: string;
}

async function load(): Promise<LoadedList> {
  const response = await fetch(listUrl);

  if (!response.ok) throw new Error(`The artist list did not load (${response.status}).`);

  const data = (await response.json()) as AmmitList;

  return { total: data.total, index: new ArtistIndex(data.artists), updated: data.updated };
}

/**
 * Which songs the radio skips: songs by an artist on the Ammit list.
 * The build downloads the list, so each deploy has the list of that day.
 */
export default class BlocklistService extends Service {
  @service("url-state") declare urlState: UrlStateService;

  /**
   * Artists that the user took off the list with Undo, by `ListedArtist.id`.
   * Undo saved an `artistKey` of the name before the app used the Ammit list.
   */
  allowed = trackedSet<string>(readStored<string[]>(ALLOWED_KEY) ?? []);

  list: Promise<LoadedList> = load();

  /**
   * Made with the list, so that it has the list before code that awaits `list` goes on.
   * The radio awaits `list`, then calls `find`.
   */
  #state = getPromiseState(this.list);

  get confirmedOnly(): boolean {
    return this.urlState.param(PARAMS.confirmedOnly) === "1";
  }

  set confirmedOnly(value: boolean) {
    this.urlState.update({ [PARAMS.confirmedOnly]: value ? "1" : null });
  }

  /**
   * The artist of a video, if the loaded list has it.
   * Before the list loads, no artist is listed.
   */
  find(video: Video): ListedArtist | undefined {
    return this.#state.resolved?.index.find(video);
  }

  /**
   * Whether the radio skips the songs of a listed artist.
   */
  blocks(artist: ListedArtist): boolean {
    if (this.confirmedOnly && artist.confidence !== "confirmed") return false;

    return !this.allowed.has(artist.id) && !this.allowed.has(artistKey(artist.name));
  }

  /**
   * The listed artist of a video, when the radio skips their songs.
   */
  blockedArtistOf(video: Video): ListedArtist | undefined {
    const artist = this.find(video);

    return artist && this.blocks(artist) ? artist : undefined;
  }

  allow(artist: ListedArtist) {
    this.allowed.add(artist.id);
    writeStored(ALLOWED_KEY, Array.from(this.allowed));
  }
}
