import { categoryArt, EVENT_ART } from "@/lib/category-art";
import { toIsoDay } from "@/lib/dates";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { suggestedDestinations } from "@/lib/mock-data/home";
import { FALLBACK_IMAGE } from "@/lib/queries/experiences";

import type {
  ActivitySuggestion,
  DateRange,
  DestinationSuggestion,
  EventSuggestion,
  ExperienceSuggestion,
  GuestCounts,
  SearchExperiencesParams,
} from "./search.types";

export { FALLBACK_IMAGE };

/** Midnight today, local time: the earliest day a search can be for. */
export function startOfToday(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export { toIsoDay };

/** A results page link, carrying the searched day, and the last day of a range, when there are any. */
export function withDate(path: string, isoDay: string | null, isoUntil?: string | null): string {
  if (!isoDay) return path;
  const joiner = path.includes("?") ? "&" : "?";
  return isoUntil ? `${path}${joiner}date=${isoDay}&until=${isoUntil}` : `${path}${joiner}date=${isoDay}`;
}

/** A results page link, carrying the party size and whether children are coming, when given. */
export function withGuests(path: string, guests: number, children: boolean): string {
  const params = [guests > 0 && `guests=${guests}`, children && "children=true"].filter(Boolean);
  if (params.length === 0) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${params.join("&")}`;
}

/** The `date` and `until` a results link carries for the dates in the bar; past dates are dropped. */
export function linkDates({ start, end }: DateRange): { day: string | null; until: string | null } {
  const day = start && start >= startOfToday() ? toIsoDay(start) : null;
  return { day, until: day && end && toIsoDay(end) !== day ? toIsoDay(end) : null };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "1 adult, 2 children, 1 infant"; only the groups picked. */
export function formatGuests(counts: { adults: number; children: number; infants: number }): string {
  const parts = [];
  if (counts.adults > 0) parts.push(plural(counts.adults, "adult", "adults"));
  if (counts.children > 0) parts.push(plural(counts.children, "child", "children"));
  if (counts.infants > 0) parts.push(plural(counts.infants, "infant", "infants"));
  return parts.join(", ");
}

export const DEFAULT_DESTINATIONS: DestinationSuggestion[] = [
  ...suggestedDestinations,
  { id: "abeokuta", city: "Abeokuta, Nigeria", description: "For its iconic rocks and heritage" },
  { id: "jos", city: "Jos, Nigeria", description: "For its cool highlands and scenic plateaus" },
  { id: "bauchi", city: "Bauchi, Nigeria", description: "For wildlife safaris and natural beauty" },
  { id: "kaduna", city: "Kaduna, Nigeria", description: "For its rich trade crossroads" },
  { id: "enugu", city: "Enugu, Nigeria", description: "For the coal city hills and culture" },
  { id: "benin-city", city: "Benin City, Nigeria", description: "For royal arts and ancient history" },
  { id: "kano", city: "Kano, Nigeria", description: "For historic city walls and dyeing pits" },
  { id: "owerri", city: "Owerri, Nigeria", description: "For lively nightlife and hospitality" },
];

const ACTIVITIES: Omit<ActivitySuggestion, "icon">[] = [
  { id: "local-food-drinks", label: "Local food & drinks", subtitle: "Street eats, cafés, and culinary tours" },
  { id: "street-food-markets", label: "Street food & markets", subtitle: "Local delicacies and bustling night markets" },
  { id: "cafes-coffee-culture", label: "Cafés & coffee culture", subtitle: "Artisan coffee, cozy spots, and pastry shops" },
  { id: "bars-nightlife-drinks", label: "Bars & nightlife drinks", subtitle: "Cocktail bars, speakeasies, and rooftop lounges" },
  { id: "culture-history", label: "Culture & history", subtitle: "Museums, heritage, and local stories" },
  { id: "museums-heritage-sites", label: "Museums & heritage sites", subtitle: "Historical landmarks, art galleries, and monuments" },
  { id: "local-traditions-festivals", label: "Local traditions & festivals", subtitle: "Cultural celebrations and traditional ceremonies" },
  { id: "historic-neighborhoods-landmarks", label: "Historic neighborhoods", subtitle: "Iconic districts, architecture, and heritage walks" },
  { id: "nature-outdoors", label: "Nature & outdoors", subtitle: "Fresh air, trails, and open spaces" },
  { id: "hiking-trails", label: "Hiking & trails", subtitle: "Scenic routes and guided outdoor walks" },
  { id: "beaches-waterfronts", label: "Beaches & waterfronts", subtitle: "Boat cruises, beach days, and coastal fun" },
  { id: "parks-green-spaces", label: "Parks & green spaces", subtitle: "Botanical gardens, picnic spots, and urban parks" },
  { id: "art-creativity", label: "Art & creativity", subtitle: "Galleries, murals, and creative workshops" },
  { id: "wellness-calm", label: "Wellness & calm", subtitle: "Spas, quiet spots, and yoga sessions" },
  { id: "street-life", label: "Street life", subtitle: "Markets, corners, and everyday city buzz" },
  { id: "events-live-shows", label: "Events & live shows", subtitle: "Concerts, festivals, and live music" },
];

/** The category illustration for each activity: the same art as the "Discover by categories" pills. */
export const DEFAULT_ACTIVITIES: ActivitySuggestion[] = ACTIVITIES.map((act) => ({
  ...act,
  icon: categoryArt(act.id, act.label),
}));

/** Events show the nav's Events illustration. */
export const EVENT_ICON = EVENT_ART;

/** Experiences show the nav's Experiences illustration. */
export const EXPERIENCE_ICON = "/icons/nav/experiences.png";

// HARDCODED until the backend has an events search. Replace with a query hook returning the same shape.
export const DEFAULT_EVENTS: EventSuggestion[] = [
  { id: "lagos-jazz-night", title: "Lagos Jazz Night", subtitle: "Lagos · Live music · from NGN 8,000" },
  { id: "amapiano-rooftop-party", title: "Amapiano Rooftop Party", subtitle: "Lagos · Nightlife · from NGN 12,000" },
  { id: "abuja-food-drink-festival", title: "Abuja Food & Drink Festival", subtitle: "Abuja · Food & drink · from NGN 5,000" },
  { id: "stand-up-comedy-live", title: "Stand-Up Comedy Live", subtitle: "Lagos · Comedy · from NGN 6,000" },
  { id: "ibadan-highlife-evening", title: "Ibadan Highlife Evening", subtitle: "Ibadan · Live music · from NGN 4,000" },
  { id: "art-film-weekender", title: "Art & Film Weekender", subtitle: "Lagos · Arts & film · from NGN 3,500" },
];

/** "3 guests", "3 guests, 1 infant"; empty for nobody. */
export function formatGuestsText(counts: GuestCounts) {
  const total = counts.adults + counts.children + counts.infants;
  if (total <= 0) return "";
  return `${total} guest${total > 1 ? "s" : ""}${counts.infants > 0 ? `, ${counts.infants} infant${counts.infants > 1 ? "s" : ""}` : ""}`;
}

export function formatExperienceSubtitle(
  exp: Pick<ExperienceSuggestion, "city" | "price_from" | "currency" | "headline">,
): string {
  const cityPrefix = exp.city ? `${exp.city} · ` : "";
  if (exp.price_from != null) {
    const currency = exp.currency ?? "NGN";
    return `${cityPrefix}from ${currency} ${exp.price_from.toLocaleString()}`;
  }
  return exp.headline ? `${cityPrefix}${exp.headline}` : "Experience";
}

export const searchExperiencesQueryKey = (search?: string, limit?: number) =>
  ["experiences", "filter", { search: search?.trim().toLowerCase() ?? "", limit }] as const;

export function useSearchExperiences({
  search,
  limit = 5,
  enabled = true,
}: SearchExperiencesParams = {}) {
  const trimmed = search?.trim() ?? "";
  return useQuery({
    queryKey: searchExperiencesQueryKey(trimmed, limit),
    queryFn: async () => {
      const { data } = await apiClient.get<{ items: ExperienceSuggestion[]; total: number }>(
        "/experiences/filter",
        {
          params: {
            search: trimmed,
            limit,
          },
        },
      );
      return data?.items ?? [];
    },
    enabled: enabled && trimmed.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
