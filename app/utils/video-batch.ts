import type { Video } from "#utils/google.ts";

/**
 * The most ids that `videos.list` takes in one call.
 */
const BATCH = 50;

/**
 * Collects the videos that the app asks for in one task, and reads them 50 to a call.
 * A queue of 50 songs costs 1 quota unit, not 50.
 */
export class VideoBatch {
  #read: (ids: string[]) => Promise<Video[]>;
  #waiting = new Map<string, PromiseWithResolvers<Video | undefined>>();
  #flush: ReturnType<typeof setTimeout> | undefined;

  constructor(read: (ids: string[]) => Promise<Video[]>) {
    this.#read = read;
  }

  get(id: string): Promise<Video | undefined> {
    let waiting = this.#waiting.get(id);

    if (!waiting) {
      waiting = Promise.withResolvers<Video | undefined>();
      this.#waiting.set(id, waiting);
    }

    if (!this.#flush) this.#flush = setTimeout(() => this.#send(), 0);

    return waiting.promise;
  }

  #send() {
    const waiting = this.#waiting;

    this.#waiting = new Map();
    this.#flush = undefined;

    const ids = Array.from(waiting.keys());

    for (let at = 0; at < ids.length; at += BATCH) {
      const chunk = ids.slice(at, at + BATCH);

      this.#read(chunk).then(
        (videos) => {
          const byId = new Map(videos.map((video) => [video.song.id, video]));

          for (const id of chunk) waiting.get(id)?.resolve(byId.get(id));
        },
        (error: unknown) => {
          for (const id of chunk) waiting.get(id)?.reject(error);
        },
      );
    }
  }
}
