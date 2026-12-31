"use client";

import { readProfile, type Profile } from "./quote";
import { storedValue } from "./stored";

// Kept in this browser only. It is not a login, and nobody has checked it.
const profile = storedValue<Profile>("kalasetu-artisan-profile", readProfile);

/** undefined while the page starts, null when there is no profile. */
export const useProfile = profile.use;

/** Returns false if the browser will forget it when the page closes. */
export function saveProfile(next: Profile): boolean {
  return profile.set(next, JSON.stringify(next));
}

export function clearProfile() {
  profile.set(null, "");
}
