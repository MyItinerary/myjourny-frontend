import { formatDateRange, parseIsoDay, toIsoDay } from "@/lib/dates";
import { useInfiniteFilteredExperiences, type ExperienceFilters } from "@/lib/queries/experiences";

import {
  ALL_CATEGORIES,
  ALL_FLAGS,
  DURATION_OPTIONS,
  EVENT_FLAGS,
  EXPERIENCE_FLAGS,
  FOR_YOU_CATEGORY_SLUGS,
  GENRE_CATEGORY_SLUGS,
  isTypeShown,
  ROW_CATEGORIES,
  SHOW_SUBCATEGORIES_WITHOUT_QUIZ,
  SUBCATEGORIES,
  TIME_OF_DAY_OPTIONS,
  type CatalogCategory,
  type CatalogSubcategory,
} from "./filter-catalog";
import { FALLBACK_TAXONOMY, focusCategory, type Taxonomy } from "./category-taxonomy";
import type {
  DateRange,
  DurationBand,
  ListingType,
  PriceRange,
  ResultsFilters,
  RowChip,
  TimeOfDay,
} from "./search-results.types";

export const PRICE_CEILING = 100_000;
export const PRICE_STEP = 1_000;
export const UNDER_15K: PriceRange = { min: null, max: 15_000 };

export const EMPTY_FILTERS: ResultsFilters = {
  types: [],
  categories: [],
  subcategories: [],
  dateRange: { start: null, end: null },
  price: { min: null, max: null },
  free: false,
  timeOfDay: null,
  duration: null,
  languages: [],
  groups: {},
  flags: {},
  groupSize: 1,
};

const categoryBySlug = new Map(ALL_CATEGORIES.map((c) => [c.slug, c]));
const subcategoryBySlug = new Map(SUBCATEGORIES.map((s) => [s.slug, s]));

export function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}

export { formatDateRange };

export function formatPriceRange({ min, max }: PriceRange): string {
  if (min == null && max == null) return "";
  if (min == null) return `Under ${formatNaira(max as number)}`;
  if (max == null) return `Over ${formatNaira(min)}`;
  return `${formatNaira(min)} – ${formatNaira(max)}`;
}

export function hasDateRange(range: DateRange): boolean {
  return range.start !== null;
}

export function hasPrice(price: PriceRange): boolean {
  return price.min !== null || price.max !== null;
}

/** The one type chosen, or null when neither or both are (everything). */
export function activeType(filters: ResultsFilters): ListingType | null {
  return filters.types.length === 1 ? filters.types[0] : null;
}

export function flagValue(filters: ResultsFilters, id: string): boolean {
  const def = ALL_FLAGS.find((f) => f.id === id);
  return filters.flags[id] ?? def?.defaultOn ?? false;
}

/** Genre only shows on Events once Music or Parties is selected. */
export function isGenreVisible(filters: ResultsFilters): boolean {
  return activeType(filters) === "events" && filters.categories.some((slug) => GENRE_CATEGORY_SLUGS.includes(slug));
}

const EXPERIENCE_ONLY_GROUPS = ["booking", "fitness", "included", "style"];
const EVENT_ONLY_GROUPS = ["genre", "seating"];

function omit<T extends Record<string, unknown>>(record: T, keys: string[]): T {
  return Object.fromEntries(Object.entries(record).filter(([k]) => !keys.includes(k))) as T;
}

/** What each filter that applies to one type alone currently holds, so a type change can drop them. */
function typeSpecificCount(filters: ResultsFilters, type: ListingType): number {
  if (type === "experiences") {
    return (
      (filters.duration ? 1 : 0) +
      filters.languages.length +
      (filters.groupSize > 1 ? 1 : 0) +
      EXPERIENCE_ONLY_GROUPS.reduce((n, id) => n + (filters.groups[id]?.length ?? 0), 0) +
      EXPERIENCE_FLAGS.filter((f) => filters.flags[f.id]).length
    );
  }
  return (
    EVENT_ONLY_GROUPS.reduce((n, id) => n + (filters.groups[id]?.length ?? 0), 0) +
    EVENT_FLAGS.filter((f) => f.id in filters.flags && filters.flags[f.id] !== (f.defaultOn ?? false)).length
  );
}

function dropTypeSpecific(filters: ResultsFilters, type: ListingType): ResultsFilters {
  if (type === "experiences") {
    return {
      ...filters,
      duration: null,
      languages: [],
      groupSize: 1,
      groups: omit(filters.groups, EXPERIENCE_ONLY_GROUPS),
      flags: omit(filters.flags, EXPERIENCE_FLAGS.map((f) => f.id)),
    };
  }
  return {
    ...filters,
    groups: omit(filters.groups, EVENT_ONLY_GROUPS),
    flags: omit(filters.flags, EVENT_FLAGS.map((f) => f.id)),
  };
}

/**
 * Subcategories are filters of their own, but only experiences have them; Genre needs Music or Parties.
 * While events are hidden, the Events type is dropped too, since there's no chip to remove it with.
 */
function normalize(input: ResultsFilters, known?: ReadonlySet<string>): ResultsFilters {
  const filters = isTypeShown("events") ? input : withoutEvents(input);
  const isKnown = (slug: string) => (known ? known.has(slug) : subcategoryBySlug.has(slug));
  const subcategories = activeType(filters) === "events" ? [] : filters.subcategories.filter(isKnown);
  const withSubs = { ...filters, subcategories };
  return isGenreVisible(withSubs) ? withSubs : { ...withSubs, groups: omit(withSubs.groups, ["genre"]) };
}

function withoutEvents(filters: ResultsFilters): ResultsFilters {
  if (!filters.types.includes("events")) return filters;
  return dropTypeSpecific({ ...filters, types: filters.types.filter((t) => t !== "events") }, "events");
}

/**
 * Chooses or clears a type. Choosing one limits categories to its own and adds its filters;
 * whatever no longer applies is removed, and `cleared` says how many filters that was.
 */
export function toggleType(
  filters: ResultsFilters,
  type: ListingType,
  known?: ReadonlySet<string>,
): { filters: ResultsFilters; cleared: number } {
  const types = filters.types.includes(type) ? filters.types.filter((t) => t !== type) : [...filters.types, type];
  const next = activeType({ ...filters, types });
  let result: ResultsFilters = { ...filters, types };
  let cleared = 0;

  (["experiences", "events"] as const).forEach((t) => {
    if (next !== t) {
      cleared += typeSpecificCount(result, t);
      result = dropTypeSpecific(result, t);
    }
  });
  if (next) {
    const keep = (slug: string) => categoryBySlug.get(slug)?.kind === next;
    const dropped = result.categories.filter((s) => !keep(s)).length;
    cleared += dropped;
    result = { ...result, categories: result.categories.filter(keep) };
  }
  const normalized = normalize(result, known);
  cleared += result.subcategories.length - normalized.subcategories.length;
  return { filters: normalized, cleared };
}

/**
 * `known` is every subcategory slug there is (from the taxonomy); without it, the catalogue's.
 */
export function normalizeFilters(filters: ResultsFilters, known?: ReadonlySet<string>): ResultsFilters {
  return normalize(filters, known);
}

/**
 * Swaps the picked category for another. Price, area, time of day and dates carry over. What belongs to the
 * old category (its subcategories) or to the other type is cleared, and `cleared` says how many filters that was.
 */
export function changeCategory(
  filters: ResultsFilters,
  slug: string,
  known?: ReadonlySet<string>,
): { filters: ResultsFilters; cleared: number } {
  const kind = categoryBySlug.get(slug)?.kind ?? "experiences";
  const other: ListingType = kind === "experiences" ? "events" : "experiences";
  const cleared =
    filters.subcategories.length +
    typeSpecificCount(filters, other) +
    filters.categories.filter((s) => s !== slug && categoryBySlug.get(s)?.kind === other).length;
  const next = dropTypeSpecific(
    { ...filters, types: filters.types.filter((t) => t === kind), categories: [slug], subcategories: [] },
    other,
  );
  return { filters: normalize(next, known), cleared };
}

/** Badge on "Filters": every filter that's on, categories and subcategories included. */
export function countActiveFilters(filters: ResultsFilters): number {
  const type = activeType(filters);
  const groups = Object.values(filters.groups).reduce((n, values) => n + values.length, 0);
  const flags = ALL_FLAGS.filter(
    (f) => (type === null || f.scope === type) && filters.flags[f.id] && !f.defaultOn,
  ).length;
  return (
    filters.types.length +
    filters.categories.length +
    filters.subcategories.length +
    (hasDateRange(filters.dateRange) ? 1 : 0) +
    (hasPrice(filters.price) ? 1 : 0) +
    (filters.free ? 1 : 0) +
    (filters.timeOfDay ? 1 : 0) +
    (filters.duration ? 1 : 0) +
    filters.languages.length +
    groups +
    flags +
    (filters.groupSize > 1 ? 1 : 0)
  );
}

function ageLabel(filters: ResultsFilters): string | null {
  const [first, ...rest] = filters.groups.age ?? [];
  if (!first) return null;
  const label = first === "all-ages" ? "All ages" : first === "family-friendly" ? "Family friendly" : first;
  return rest.length ? `${label} +${rest.length}` : label;
}

function languagesLabel(filters: ResultsFilters): string | null {
  const [first, ...rest] = filters.languages;
  if (!first) return null;
  return rest.length ? `${first} +${rest.length}` : first;
}

/**
 * The row after "Filters": selected categories newest first, then selected subcategories; active chips;
 * the unselected dropdowns; then the rest to pick from. After the taste quiz that is the subcategories
 * on their own (events have none, so they keep their categories); otherwise it is the categories.
 * (The taste-quiz prompt lives in the panel only.) Derived, so removing a chip puts it back in its slot.
 */
export function buildRowChips(
  filters: ResultsFilters,
  { tookQuiz, taxonomy }: { tookQuiz: boolean; taxonomy?: Taxonomy },
): RowChip[] {
  const focus = focusCategory(filters.categories);
  if (focus) return buildFocusRow(filters, focus, (taxonomy ?? FALLBACK_TAXONOMY)[focus.slug] ?? [], tookQuiz);
  const type = activeType(filters);
  const subcategoriesAsFilters = tookQuiz && type !== "events";

  const selectedCategories: RowChip[] = filters.categories.flatMap((slug) => {
    const category = categoryBySlug.get(slug);
    return category ? [{ kind: "category" as const, key: `cat-${slug}`, slug, label: category.label, selected: true }] : [];
  });
  const selectedSubcategories: RowChip[] = subcategoriesAsFilters
    ? filters.subcategories.flatMap((slug) => {
        const sub = subcategoryBySlug.get(slug);
        return sub ? [{ kind: "subcategory" as const, key: `sub-${slug}`, slug, label: sub.label, selected: true }] : [];
      })
    : [];
  const selected: RowChip[] = [...selectedCategories, ...selectedSubcategories];

  const dateLabel = hasDateRange(filters.dateRange) ? formatDateRange(filters.dateRange) : null;
  const durationLabel = DURATION_OPTIONS.find((o) => o.value === filters.duration)?.label ?? null;
  const filterChips: { chip: RowChip; active: boolean }[] = [
    ...(type
      ? [{ chip: { kind: "active", key: "active-type", id: "type", label: type === "events" ? "Events" : "Experiences" } as RowChip, active: true }]
      : []),
    { chip: { kind: "dropdown", key: "dd-dates", id: "dates", label: dateLabel ?? "Dates", active: dateLabel !== null }, active: dateLabel !== null },
    ...(filters.free || hasPrice(filters.price)
      ? [{ chip: { kind: "active", key: "active-price", id: "price", label: filters.free ? "Free" : formatPriceRange(filters.price) } as RowChip, active: true }]
      : []),
    ...(filters.timeOfDay
      ? [{ chip: { kind: "active", key: "active-time", id: "timeOfDay", label: TIME_OF_DAY_OPTIONS.find((o) => o.value === filters.timeOfDay)?.label ?? "" } as RowChip, active: true }]
      : []),
    ...(type === "experiences"
      ? [
          { chip: { kind: "dropdown", key: "dd-duration", id: "duration", label: durationLabel ?? "Duration", active: durationLabel !== null } as RowChip, active: durationLabel !== null },
          { chip: { kind: "dropdown", key: "dd-languages", id: "languages", label: languagesLabel(filters) ?? "Languages", active: filters.languages.length > 0 } as RowChip, active: filters.languages.length > 0 },
        ]
      : []),
    ...(type === "events"
      ? [{ chip: { kind: "dropdown", key: "dd-age", id: "age", label: ageLabel(filters) ?? "Age limit", active: ageLabel(filters) !== null } as RowChip, active: ageLabel(filters) !== null }]
      : []),
  ];

  const rest: RowChip[] = subcategoriesAsFilters
    ? SUBCATEGORIES.filter((sub) => !filters.subcategories.includes(sub.slug)).map((sub) => ({
        kind: "subcategory" as const,
        key: `sub-${sub.slug}`,
        slug: sub.slug,
        label: sub.label,
        selected: false,
      }))
    : ROW_CATEGORIES.filter((c) => isTypeShown(c.kind) && (!type || c.kind === type) && !filters.categories.includes(c.slug))
        .sort((a, b) => Number(tookQuiz && FOR_YOU_CATEGORY_SLUGS.includes(b.slug)) - Number(tookQuiz && FOR_YOU_CATEGORY_SLUGS.includes(a.slug)))
        .map((c) => ({
          kind: "category" as const,
          key: `cat-${c.slug}`,
          slug: c.slug,
          label: c.label,
          selected: false,
        }));

  return [
    ...selected,
    ...filterChips.filter((c) => c.active).map((c) => c.chip),
    ...filterChips.filter((c) => !c.active).map((c) => c.chip),
    ...rest,
  ];
}

/** Whether this guest can pick subcategories: after the taste quiz, unless the setting shows them to everyone. */
export function subcategoriesUnlocked(tookQuiz: boolean): boolean {
  return tookQuiz || SHOW_SUBCATEGORIES_WITHOUT_QUIZ;
}

/**
 * The row once an experience category is picked: that category (with an X), its subcategories (picked ones
 * first, newest first), then Dates, Time of day and Price. No other categories. Before the taste quiz the
 * subcategories stay out of the row (the panel says how to unlock them), apart from any already picked.
 */
function buildFocusRow(
  filters: ResultsFilters,
  focus: CatalogCategory,
  subcategories: CatalogSubcategory[],
  tookQuiz: boolean,
): RowChip[] {
  const subChip = (sub: CatalogSubcategory, selected: boolean): RowChip => ({
    kind: "subcategory",
    key: `sub-${sub.slug}`,
    slug: sub.slug,
    label: sub.label,
    selected,
  });
  const picked = filters.subcategories.flatMap((slug) => {
    const sub = subcategories.find((s) => s.slug === slug);
    return sub ? [subChip(sub, true)] : [];
  });
  const rest = subcategoriesUnlocked(tookQuiz)
    ? subcategories.filter((s) => !filters.subcategories.includes(s.slug)).map((s) => subChip(s, false))
    : [];

  const dateLabel = hasDateRange(filters.dateRange) ? formatDateRange(filters.dateRange) : null;
  const timeLabel = TIME_OF_DAY_OPTIONS.find((o) => o.value === filters.timeOfDay)?.label ?? null;
  const priceLabel = filters.free ? "Free" : hasPrice(filters.price) ? formatPriceRange(filters.price) : null;

  return [
    { kind: "category", key: `cat-${focus.slug}`, slug: focus.slug, label: focus.label, selected: true },
    ...picked,
    ...rest,
    { kind: "dropdown", key: "dd-dates", id: "dates", label: dateLabel ?? "Dates", active: dateLabel !== null },
    { kind: "dropdown", key: "dd-time", id: "timeOfDay", label: timeLabel ?? "Time of day", active: timeLabel !== null },
    { kind: "dropdown", key: "dd-price", id: "price", label: priceLabel ?? "Price", active: priceLabel !== null },
  ];
}

/** "Local food & drinks in Lagos": the heading once an experience category is picked. */
export function buildFocusHeading(categoryLabel: string, city = "Lagos"): string {
  return `${categoryLabel} in ${city}`;
}

/** "Lagos" -> "Things to do in Lagos"; any other search is shown as typed. */
export function buildResultsHeading(subject: { kind: "city" | "category" | "query"; label: string }): string {
  switch (subject.kind) {
    case "city":
      return `Things to do in ${subject.label}`;
    case "category":
      return subject.label;
    case "query":
      return `Results for “${subject.label}”`;
  }
}

export function formatResultsCount(total: number | undefined, failed = false): string {
  if (failed) return "(Failed to load)";
  if (total === undefined) return "";
  return `(${total} ${total === 1 ? "result" : "results"})`;
}

/** What the panel's footer button counts: "50 experiences", "12 events" or "50 results". */
export function resultsNoun(filters: ResultsFilters, total: number): string {
  const type = activeType(filters);
  if (type === "events") return total === 1 ? "event" : "events";
  if (type === "experiences") return total === 1 ? "experience" : "experiences";
  return total === 1 ? "result" : "results";
}

export function durationBand(value: DurationBand | null) {
  return DURATION_OPTIONS.find((o) => o.value === value);
}

/** Maps the filter state to what the listing API understands today. Everything else is held in state only. */
/** The range a results link carries in `date` and `until`; one day without `until`. */
export function dateRangeFromLink(date?: string, until?: string): DateRange {
  const start = parseIsoDay(date);
  if (!start) return EMPTY_FILTERS.dateRange;
  const end = parseIsoDay(until);
  return { start, end: end && end >= start ? end : start };
}

// Listings only store day or night until the API takes the finer times.
const LISTING_TIME_OF_DAY: Record<TimeOfDay, string> = {
  morning: "day",
  afternoon: "day",
  evening: "night",
  late_night: "night",
};

/** The API's `date` takes one day, so a longer range doesn't narrow results yet. */
function singleDay({ start, end }: DateRange): string | undefined {
  if (!start) return undefined;
  return !end || toIsoDay(end) === toIsoDay(start) ? toIsoDay(start) : undefined;
}

export function toExperienceFilters(filters: ResultsFilters): ExperienceFilters {
  const duration = durationBand(filters.duration);
  return {
    date: singleDay(filters.dateRange),
    guests: filters.groupSize > 1 ? filters.groupSize : undefined,
    // The listing takes one interest slug: the newest subcategory, else the newest category.
    interest: filters.subcategories[0] ?? filters.categories[0],
    price_min: filters.free ? undefined : (filters.price.min ?? undefined),
    price_max: filters.free ? 0 : (filters.price.max ?? undefined),
    duration_min: duration?.min ?? undefined,
    duration_max: duration?.max ?? undefined,
    time_of_day: filters.timeOfDay ? LISTING_TIME_OF_DAY[filters.timeOfDay] : undefined,
  };
}

export function useResultsListing(params: {
  city?: string;
  /** The category the page is about; a category chosen in the row takes over from it. */
  interest?: string;
  search?: string;
  /** Children are coming: adults-only listings drop out. */
  children?: boolean;
  filters: ResultsFilters;
  pageSize: number;
}) {
  const mapped = toExperienceFilters(params.filters);
  return useInfiniteFilteredExperiences({
    city: params.city,
    search: params.search,
    children: params.children || undefined,
    pageSize: params.pageSize,
    ...mapped,
    interest: mapped.interest ?? params.interest,
  });
}

