import { module, test } from "qunit";

import { ListReader } from "#utils/list-reader.ts";

/**
 * A YouTube player that has its songs at once, but only in an element that is on the page,
 * because an iframe outside the page never loads.
 */
class PagePlayer {
  constructor(target: HTMLElement, options: YT.PlayerOptions) {
    if (!target.isConnected) return;

    queueMicrotask(() => options.events?.onReady?.({ target: this } as unknown as YT.PlayerEvent));
  }

  getPlaylist() {
    return ["aaaaaaaaaaa"];
  }

  destroy() {}
}

const api = { Player: PagePlayer } as unknown as typeof YT;

module("Unit | list reader", function () {
  test("it reads lists after its place on the page is made again", async function (assert) {
    const reader = new ListReader();
    const fixture = document.querySelector("#qunit-fixture") as HTMLElement;
    const first = document.createElement("div");
    const second = document.createElement("div");

    fixture.append(first);

    const unmount = reader.mount(first, api);

    assert.deepEqual(await reader.read("RDone"), ["aaaaaaaaaaa"]);

    unmount();
    first.remove();
    fixture.append(second);
    reader.mount(second, api);

    const late = new Promise((resolve) => setTimeout(() => resolve("no answer"), 500));

    assert.deepEqual(await Promise.race([reader.read("RDtwo"), late]), ["aaaaaaaaaaa"]);
  });
});
