/**
 * Reads the video ids of a YouTube list (a mix, an album, a playlist) with hidden players
 * that never play. The Data API cannot read a mix, and the visible player must keep playing.
 *
 * Each read gets its own player, which goes away when it has the songs, so the answer of one
 * read can never be taken for the answer of another.
 */
export class ListReader {
  #host: Promise<{ element: HTMLElement; api: typeof YT }>;
  #resolveHost!: (host: { element: HTMLElement; api: typeof YT }) => void;

  /**
   * A second read of one list gives the same songs.
   */
  #cache = new Map<string, Promise<string[]>>();

  constructor() {
    this.#host = new Promise((resolve) => (this.#resolveHost = resolve));
  }

  /**
   * The element that holds the hidden players. Returns what removes them.
   */
  mount(element: HTMLElement, api: typeof YT): () => void {
    this.#resolveHost({ element, api });

    return () => element.replaceChildren();
  }

  read(list: string): Promise<string[]> {
    const cached = this.#cache.get(list);

    if (cached) return cached;

    const read = this.#read(list);

    this.#cache.set(list, read);
    read.catch(() => this.#cache.delete(list));

    return read;
  }

  async #read(list: string): Promise<string[]> {
    const { element, api } = await this.#host;
    const target = document.createElement("div");

    element.append(target);

    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (ids: string[] | undefined) => {
        if (done) return;

        done = true;
        window.clearTimeout(timer);
        player.destroy();
        target.remove();

        if (ids) resolve(ids);
        else reject(new Error("YouTube could not load this list."));
      };
      const check = (event: { target: YT.Player }) => {
        const ids = event.target.getPlaylist();

        if (ids?.length) finish(ids);
      };
      const timer = window.setTimeout(() => finish(undefined), 10_000);
      const player = new api.Player(target, {
        width: "1",
        height: "1",
        playerVars: { listType: "playlist", list, autoplay: 0, mute: 1 },
        events: { onReady: check, onStateChange: check, onError: () => finish(undefined) },
      });
    });
  }
}

/**
 * The songs of several lists. A list that YouTube cannot load gives no songs, and the others stay.
 */
export async function readAll(reader: ListReader, lists: readonly string[]): Promise<string[][]> {
  const read = await Promise.allSettled(lists.map((list) => reader.read(list)));

  return read.map((result) => (result.status === "fulfilled" ? result.value : []));
}
