import {
  COLLECTIONS,
  DURATION_OPTIONS,
  EVENT_CATEGORIES,
  EVENT_FLAGS,
  EVENT_GROUPS,
  EXPERIENCE_CATEGORIES,
  EXPERIENCE_FLAGS,
  EXPERIENCE_GROUPS,
  FOR_YOU_CATEGORY_SLUGS,
  isTypeShown,
  LANGUAGE_OPTIONS,
  PLACE_GROUPS,
  SUBCATEGORIES,
  TIME_OF_DAY_OPTIONS,
  TYPE_OPTIONS,
  WHO_IT_SUITS_GROUPS,
  type CatalogOption,
  type ChipGroup,
} from "./filter-catalog";
import { FALLBACK_TAXONOMY, focusCategory, type Taxonomy } from "./category-taxonomy";
import { activeType, flagValue, isGenreVisible, subcategoriesUnlocked, UNDER_15K } from "./search-results";
import type {
  PanelBlock,
  PanelCategory,
  PanelFocus,
  PanelGroup,
  PanelModel,
  ResultsFilters,
} from "./search-results.types";

function toGroup(id: string, label: string, options: CatalogOption[], selected: string[]): PanelGroup {
  return {
    id,
    label,
    options: options.map((o) => ({ value: o.value, label: o.label, selected: selected.includes(o.value), disabled: !!o.disabled })),
  };
}

function chipGroup(def: ChipGroup, filters: ResultsFilters): PanelGroup {
  return toGroup(def.id, def.label, def.options, filters.groups[def.id] ?? []);
}

export function isTonight(filters: ResultsFilters): boolean {
  const { start, end } = filters.dateRange;
  const today = new Date();
  return !!start && !!end && start.toDateString() === today.toDateString() && end.toDateString() === start.toDateString();
}

export function isWeekend(filters: ResultsFilters): boolean {
  const { start, end } = filters.dateRange;
  return !!start && !!end && start.getDay() === 6 && end.getTime() - start.getTime() === 24 * 60 * 60 * 1000;
}

function flagsBlock(defs: { id: string; label: string }[], filters: ResultsFilters): PanelBlock {
  return { kind: "flags", items: defs.map((f) => ({ id: f.id, label: f.label, on: flagValue(filters, f.id) })) };
}

function groupBlock(def: ChipGroup, filters: ResultsFilters): PanelBlock {
  return { kind: "group", group: chipGroup(def, filters) };
}

function experienceBlocks(filters: ResultsFilters): PanelBlock[] {
  const [booking, fitness, included, style] = EXPERIENCE_GROUPS;
  return [
    groupBlock(booking, filters),
    flagsBlock(EXPERIENCE_FLAGS.slice(0, 3), filters),
    { kind: "stepper", id: "groupSize", label: "Group size", value: filters.groupSize },
    groupBlock(fitness, filters),
    flagsBlock(EXPERIENCE_FLAGS.slice(3), filters),
    groupBlock(included, filters),
    groupBlock(style, filters),
    { kind: "group", group: toGroup("languages", "Languages", LANGUAGE_OPTIONS, filters.languages) },
    { kind: "group", group: toGroup("duration", "Duration", DURATION_OPTIONS, filters.duration ? [filters.duration] : []) },
  ];
}

function eventBlocks(filters: ResultsFilters): PanelBlock[] {
  const [genre, seating] = EVENT_GROUPS;
  return [
    ...(isGenreVisible(filters) ? [groupBlock(genre, filters)] : []),
    groupBlock(seating, filters),
    flagsBlock(EVENT_FLAGS, filters),
  ];
}

function buildFocus(
  filters: ResultsFilters,
  tookQuiz: boolean,
  taxonomy: Taxonomy | undefined,
): PanelFocus | null {
  const focus = focusCategory(filters.categories);
  if (!focus) return null;
  const subs = (taxonomy ?? FALLBACK_TAXONOMY)[focus.slug] ?? [];
  return {
    slug: focus.slug,
    label: focus.label,
    subcategories: subcategoriesUnlocked(tookQuiz)
      ? subs.map((s) => ({ slug: s.slug, label: s.label, selected: filters.subcategories.includes(s.slug) }))
      : null,
    otherCategories: EXPERIENCE_CATEGORIES.filter((c) => c.slug !== focus.slug).map((c) => ({ ...c, selected: false })),
  };
}

/**
 * Everything the "More filters" panel shows for these filters, in order. Once an experience category is
 * picked (`focus`), the category decides the type: Experiences' own filters show straight away, and the
 * category's subcategories take the place of Type and Category.
 */
export function buildPanel(
  filters: ResultsFilters,
  { tookQuiz, taxonomy }: { tookQuiz: boolean; taxonomy?: Taxonomy },
): PanelModel {
  const focus = buildFocus(filters, tookQuiz, taxonomy);
  const type = focus ? "experiences" : activeType(filters);
  const toCategory = (c: { slug: string; label: string; kind: PanelCategory["kind"] }): PanelCategory => ({
    ...c,
    selected: filters.categories.includes(c.slug),
  });

  const subcategoriesAlone = tookQuiz && type !== "events";

  const categoryGroups: PanelModel["categoryGroups"] = subcategoriesAlone
    ? []
    : type === "experiences"
      ? [{ title: null, items: EXPERIENCE_CATEGORIES.map(toCategory) }]
      : type === "events"
        ? [{ title: null, items: EVENT_CATEGORIES.map(toCategory) }]
        : !isTypeShown("events")
          ? [{ title: null, items: EXPERIENCE_CATEGORIES.map(toCategory) }]
          : [
              { title: "Experiences", items: EXPERIENCE_CATEGORIES.map(toCategory) },
              { title: "Events", items: EVENT_CATEGORIES.map(toCategory) },
            ];

  const subcategories = subcategoriesAlone
    ? SUBCATEGORIES.map((s) => ({ slug: s.slug, label: s.label, selected: filters.subcategories.includes(s.slug) }))
    : null;

  return {
    focus,
    types: TYPE_OPTIONS.filter((t) => isTypeShown(t.value)).map((t) => ({ ...t, selected: filters.types.includes(t.value) })),
    featured: [
      // "Picked for your taste" picks several categories, which a single picked category has no room for.
      ...(tookQuiz && !focus
        ? [{ id: "pickedForYou" as const, label: "Picked for your taste", selected: FOR_YOU_CATEGORY_SLUGS.every((s) => filters.categories.includes(s) || !categoryAllowed(s, type)) && filters.categories.length > 0 }]
        : []),
      { id: "tonight", label: "Tonight", selected: isTonight(filters) },
      { id: "weekend", label: "This weekend", selected: isWeekend(filters) },
      { id: "free", label: "Free", selected: filters.free },
      { id: "under15k", label: "Under ₦15,000", selected: !filters.free && filters.price.min === null && filters.price.max === UNDER_15K.max },
    ],
    categoryGroups,
    subcategories,
    showQuizPrompt: !tookQuiz,
    collections: chipGroup(COLLECTIONS, filters),
    place: PLACE_GROUPS.map((g) => chipGroup(g, filters)),
    timeOfDay: toGroup("timeOfDay", "Time of day", TIME_OF_DAY_OPTIONS, filters.timeOfDay ? [filters.timeOfDay] : []),
    whoItSuits: WHO_IT_SUITS_GROUPS.map((g) => chipGroup(g, filters)),
    typeSection:
      type === "experiences"
        ? { title: "Experiences", blocks: experienceBlocks(filters) }
        : type === "events"
          ? { title: "Events", blocks: eventBlocks(filters) }
          : null,
  };
}

function categoryAllowed(slug: string, type: ReturnType<typeof activeType>): boolean {
  const all = [...EXPERIENCE_CATEGORIES, ...EVENT_CATEGORIES];
  const kind = all.find((c) => c.slug === slug)?.kind;
  return !!kind && isTypeShown(kind) && (type === null || kind === type);
}

/** The options behind the row's Duration, Languages, Age limit and Time of day dropdowns. */
export function buildDropdownGroups(
  filters: ResultsFilters,
): Record<"duration" | "languages" | "age" | "timeOfDay", PanelGroup> {
  return {
    duration: toGroup("duration", "Duration", DURATION_OPTIONS, filters.duration ? [filters.duration] : []),
    languages: toGroup("languages", "Languages", LANGUAGE_OPTIONS, filters.languages),
    age: chipGroup(WHO_IT_SUITS_GROUPS[0], filters),
    timeOfDay: toGroup("timeOfDay", "Time of day", TIME_OF_DAY_OPTIONS, filters.timeOfDay ? [filters.timeOfDay] : []),
  };
}
