import type { ExperienceLocationDto, GuideExperience } from "./guide-listings.types";
import { isPinned } from "./listing-draft";
import type { DraftLocation } from "./listing-draft.types";

/** itin keeps at most this many places on one experience. */
export const MAX_LOCATIONS = 10;

/** The draft's locations as guests see them, by their place in the draft: the main meeting point
 * (the first one on the map) first, then the rest as they were picked. */
export function mainFirstOrder(locations: DraftLocation[]): number[] {
  const main = locations.findIndex(isPinned);
  const rest = locations.map((_, i) => i).filter((i) => i !== main);
  return main < 0 ? rest : [main, ...rest];
}

/** What itin stores for the draft's locations, main meeting point first. */
export function locationsPayload(locations: DraftLocation[]): ExperienceLocationDto[] {
  return mainFirstOrder(locations)
    .map((i) => locations[i])
    .map((l) => ({ name: l.name.trim().slice(0, 120), latitude: l.lat, longitude: l.lng }))
    .filter((l) => l.name)
    .slice(0, MAX_LOCATIONS);
}

/** The locations a saved listing goes to. Listings saved before itin kept the list have one: the
 * meeting landmark, on the listing's pin. */
export function locationsFromExperience(
  exp: Pick<GuideExperience, "locations" | "meeting_landmark" | "latitude" | "longitude">,
): DraftLocation[] {
  const saved = (exp.locations ?? [])
    .map((l) => ({ name: l.name?.trim() ?? "", lat: l.latitude ?? null, lng: l.longitude ?? null }))
    .filter((l) => l.name);
  if (saved.length) return saved;
  return exp.meeting_landmark ? [{ name: exp.meeting_landmark, lat: exp.latitude ?? null, lng: exp.longitude ?? null }] : [];
}

/** The locations with the one at `index` moved to the front, so it becomes the main meeting point. */
export function makeMain(locations: DraftLocation[], index: number): DraftLocation[] {
  const picked = locations[index];
  return picked ? [picked, ...locations.filter((_, i) => i !== index)] : locations;
}
