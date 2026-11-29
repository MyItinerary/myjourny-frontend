// The illustration every interest category and subcategory carries across the app: the
// "Discover by categories" pills, the search dropdown, the filters (Figma 2751:6485 for
// categories, 2751:5907 for subcategories). One file per slug, at /images/discovery/categories/<slug>.png.
const DIR = "/images/discovery/categories";

const WITH_ART = new Set([
  // Categories
  "local-food-drinks",
  "culture-history",
  "nature-outdoors",
  "art-creativity",
  "wellness-calm",
  "street-life",
  "events-live-shows",
  // Subcategories
  "street-food-markets",
  "cafes-coffee-culture",
  "bars-nightlife-drinks",
  "museums-heritage-sites",
  "local-traditions-festivals",
  "historic-neighborhoods-landmarks",
  "hiking-trails",
  "beaches-waterfronts",
  "parks-green-spaces",
  "galleries-exhibitions",
  "street-art-murals",
  "design-creative-spaces",
  "spas-massage",
  "yoga-meditation",
  "quiet-retreats-nature-escapes",
  "markets-vendors",
  "neighborhood-walks",
  "local-hangout-spots",
  "concerts-festivals",
  "comedy-theatre",
  "sports-watch-parties",
]);

// Slugs some screens use for the same subcategory.
const ALIASES: Record<string, string> = {
  "historic-neighborhoods": "historic-neighborhoods-landmarks",
};

/** Events everywhere carry the nav's Events illustration. */
export const EVENT_ART = "/icons/nav/events.png";

/** "Cafés & coffee culture" as "cafes-coffee-culture", the shape our category slugs take. */
export function slugOf(label: string): string {
  return label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** A category's illustration, found by slug and, failing that, by its name. Undefined when the design has none. */
export function categoryArt(slug: string, label?: string): string | undefined {
  for (const candidate of [slug, label ? slugOf(label) : undefined]) {
    if (!candidate) continue;
    const name = ALIASES[candidate] ?? candidate;
    if (WITH_ART.has(name)) return `${DIR}/${name}.png`;
  }
  return undefined;
}
