import { tracked } from "@glimmer/tracking";
import { registerDestructor } from "@ember/destroyable";

/**
 * Whether a CSS media query matches, and stays up to date while `owner` lives.
 */
export class MediaQuery {
  @tracked matches: boolean;

  constructor(owner: object, query: string) {
    const list = window.matchMedia(query);
    const change = (event: MediaQueryListEvent) => (this.matches = event.matches);

    this.matches = list.matches;
    list.addEventListener("change", change);
    registerDestructor(owner, () => list.removeEventListener("change", change));
  }
}
