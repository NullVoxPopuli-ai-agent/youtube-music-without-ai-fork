import { tracked } from "@glimmer/tracking";
import Service from "@ember/service";

const FALLBACK = "Something went wrong.";

/**
 * The error of the last click that failed, such as a sign-in or a thumbs up.
 * The `ErrorBar` shows it over the tiles, so that it moves nothing on the page.
 * An error of a tile's own content, such as a list that did not load, shows in the tile.
 */
export default class ErrorsService extends Service {
  @tracked message: string | undefined;

  /**
   * Shows the error of `work` if it fails. New work clears the error of the work before it.
   */
  watch(work: Promise<unknown>) {
    this.message = undefined;

    work.catch((error: unknown) => {
      this.message = (error instanceof Error && error.message) || FALLBACK;
    });
  }

  dismiss = () => {
    this.message = undefined;
  };
}
