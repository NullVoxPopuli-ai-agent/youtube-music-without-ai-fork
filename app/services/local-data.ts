import { tracked } from "@glimmer/tracking";
import Service, { service } from "@ember/service";

import type Owner from "@ember/owner";
import type BrowseService from "#services/browse.ts";
import type CreditsService from "#services/credits.ts";
import type FlagsService from "#services/flags.ts";
import type HistoryService from "#services/history.ts";
import type HomeService from "#services/home.ts";
import type LibraryService from "#services/library.ts";
import type MixesService from "#services/mixes.ts";
import type RatingsService from "#services/ratings.ts";
import type SimilarService from "#services/similar.ts";
import type SkipsService from "#services/skips.ts";
import type VersionsService from "#services/versions.ts";

/**
 * Sign out, and the data in this browser that goes away with it. YouTube asks an app to delete
 * the data of an account when the user takes back the consent.
 * When the token only runs out, the data stays.
 */
export default class LocalDataService extends Service {
  @service declare browse: BrowseService;
  @service declare credits: CreditsService;
  @service declare flags: FlagsService;
  @service declare history: HistoryService;
  @service declare home: HomeService;
  @service declare library: LibraryService;
  @service declare mixes: MixesService;
  @service declare ratings: RatingsService;
  @service declare similar: SimilarService;
  @service declare skips: SkipsService;
  @service declare versions: VersionsService;

  /**
   * The "Sign out?" dialog is open.
   */
  @tracked asking = false;

  /**
   * Each service deletes its old data when Ember makes it. Some have no tile on the page at first,
   * so this makes them all when the app opens.
   */
  constructor(owner: Owner) {
    super(owner);

    void [this.history, this.skips, this.ratings, this.mixes, this.browse, this.versions];
  }

  askToSignOut = () => {
    this.asking = true;
  };

  cancel = () => {
    this.asking = false;
  };

  signOut = () => {
    this.asking = false;
    this.library.signOut();

    /**
     * Keep the list in `SignOutDialog` and in the privacy policy the same as this one.
     */
    this.history.clear();
    this.skips.clear();
    this.ratings.clear();
    this.flags.clear();
    this.mixes.clear();
    this.browse.clear();
    this.credits.clear();
    this.versions.clear();
    this.similar.clear();
    this.home.clearDiscover();
  };
}
