import { categoryArt, slugOf } from "@/lib/category-art";

export { slugOf };

/** The pill's icon (see lib/category-art), found by slug and, failing that, by its name. */
export function categoryIcon(slug: string, label: string): string | undefined {
  return categoryArt(slug, label);
}

/** The design's subcategories under each category, for someone who has done the taste quiz while
 * the API has none. */
const DEFAULT_GROUPS: Record<string, string[]> = {
  "local-food-drinks": ["Street food & markets", "Cafés & coffee culture", "Bars & nightlife drinks", "Markets & vendors"],
  "culture-history": ["Museums & heritage sites", "Local traditions & festivals", "Historic neighborhoods & landmarks"],
  "nature-outdoors": ["Hiking & trails", "Beaches & waterfronts", "Parks & green spaces", "Quiet retreats & nature escapes"],
  "art-creativity": ["Galleries & exhibitions", "Street art & murals", "Design & creative spaces"],
  "wellness-calm": ["Spas & massage", "Yoga & meditation"],
  "street-life": ["Neighborhood walks", "Local hangout spots"],
  "events-live-shows": ["Concerts & festivals", "Comedy & theatre", "Sports & watch parties"],
};

export const DEFAULT_SUBCATEGORIES: { id: string; label: string; parent: string }[] = Object.entries(DEFAULT_GROUPS).flatMap(
  ([parent, labels]) => labels.map((label) => ({ id: slugOf(label), label, parent })),
);

/** The taste quiz's answers to "what are you into" (food, culture, …) as category slugs. */
const QUIZ_INTERESTS: Record<string, string> = {
  food: "local-food-drinks",
  culture: "culture-history",
  nature: "nature-outdoors",
  art: "art-creativity",
  wellness: "wellness-calm",
  "street-life": "street-life",
  events: "events-live-shows",
};

/** The categories someone picked in the quiz, as slugs. A slug saved as it is passes through. */
export function quizCategorySlugs(interests: string[] | null | undefined): string[] {
  return [...new Set((interests ?? []).map((i) => QUIZ_INTERESTS[i] ?? slugOf(i)))];
}
