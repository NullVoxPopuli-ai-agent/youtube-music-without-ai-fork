import { tracked } from "@glimmer/tracking";
import Service from "@ember/service";

import { readStored, writeStored } from "#utils/storage.ts";

const STORAGE_KEY = "radio-filter/accepted-policy";

/**
 * The date of the privacy policy. A new date asks every user to accept again.
 */
export const POLICY_DATE = "2026-12-24";

/**
 * The user accepts the privacy policy and the YouTube Terms of Service before the app starts.
 */
export default class PolicyService extends Service {
  @tracked accepted = readStored<string>(STORAGE_KEY) === POLICY_DATE;

  accept = () => {
    this.accepted = true;
    writeStored(STORAGE_KEY, POLICY_DATE);
  };
}
