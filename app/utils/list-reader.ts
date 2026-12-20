/**
 * Reads the video ids of a YouTube list (a mix, an album, a playlist) with a hidden player
 * that never plays. The Data API cannot read a mix, and the visible player must keep playing.
 */
export class ListReader {
  #ready: Promise<YT.Player>;
  #resolveReady!: (player: YT.Player) => void;

  #waiting:
    { resolve: (ids: string[]) => void; reject: (error: Error) => void; timer: number } | undefined;

  /**
   * One read at a time, because the hidden player holds one list.
   */
  #chain: Promise<unknown> = Promise.resolve();
  #last = "";

  /**
   * A second read of one list gives the same songs, and the hidden player sends no new event for it.
   */
  #cache = new Map<string, Promise<string[]>>();

  constructor() {
    this.#ready = new Promise((resolve) => (this.#resolveReady = resolve));
  }

  /**
   * Makes the hidden player in `element`. Returns what removes it.
   */
  mount(element: HTMLElement, api: typeof YT): () => void {
    const player = new api.Player(element, {
      width: "1",
      height: "1",
      playerVars: { autoplay: 0, mute: 1 },
      events: {
        onReady: (event) => this.#resolveReady(event.target),
        onStateChange: (event) => this.#onStateChange(event),
      },
    });

    return () => player.destroy();
  }

  read(list: string): Promise<string[]> {
    const cached = this.#cache.get(list);

    if (cached) return cached;

    const read = this.#chain.then(() => this.#read(list));

    this.#chain = read.catch(() => undefined);
    this.#cache.set(list, read);
    read.catch(() => this.#cache.delete(list));

    return read;
  }

  async #read(list: string): Promise<string[]> {
    const player = await this.#ready;

    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.#waiting = undefined;
        reject(new Error("YouTube did not give the songs of this list."));
      }, 10_000);

      this.#waiting = { resolve, reject, timer };
      player.cuePlaylist({ list, listType: "playlist" });
    });
  }

  /**
   * The first "cued" event can come before the songs, or carry the list of the last read.
   */
  #onStateChange(event: YT.OnStateChangeEvent) {
    const waiting = this.#waiting;

    if (!waiting || event.data !== YT.PlayerState.CUED) return;

    const ids = event.target.getPlaylist() ?? [];
    const key = ids.join();

    if (ids.length === 0) return;

    this.#waiting = undefined;
    window.clearTimeout(waiting.timer);

    /**
     * When YouTube cannot load a list, the player keeps the last one, and reports it again.
     */
    if (key === this.#last) {
      waiting.reject(new Error("YouTube could not load this list."));

      return;
    }

    this.#last = key;
    waiting.resolve(ids);
  }
}

/**
 * The songs of several lists. A list that YouTube cannot load gives no songs, and the others stay.
 */
export async function readAll(reader: ListReader, lists: readonly string[]): Promise<string[][]> {
  const read = await Promise.allSettled(lists.map((list) => reader.read(list)));

  return read.map((result) => (result.status === "fulfilled" ? result.value : []));
}
