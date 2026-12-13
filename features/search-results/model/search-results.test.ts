import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { mergeTaxonomy } from "./category-taxonomy";
import { SUBCATEGORIES } from "./filter-catalog";
import { buildPanel } from "./search-panel";
import {
  activeType,
  buildFocusHeading,
  changeCategory,
  subcategoriesUnlocked,
  buildResultsHeading,
  buildRowChips,
  countActiveFilters,
  EMPTY_FILTERS,
  formatDateRange,
  formatPriceRange,
  normalizeFilters,
  formatResultsCount,
  resultsNoun,
  dateRangeFromLink,
  toExperienceFilters,
  toggleType,
} from "./search-results";
import type { ResultsFilters } from "./search-results.types";

const withFilters = (f: Partial<ResultsFilters>): ResultsFilters => ({ ...EMPTY_FILTERS, ...f });
const labels = (f: ResultsFilters, tookQuiz = false) =>
  buildRowChips(f, { tookQuiz }).flatMap((c) => ("label" in c ? [c.label] : []));

// These cases cover events too; the events-off cases switch the flag back off.
beforeEach(() => vi.stubEnv("NEXT_PUBLIC_EVENTS_ENABLED", "true"));
afterEach(() => vi.unstubAllEnvs());

describe("buildResultsHeading", () => {
  it("words a city search as things to do", () => {
    expect(buildResultsHeading({ kind: "city", label: "Lagos" })).toBe("Things to do in Lagos");
  });
  it("shows a category as is and a free-text query quoted", () => {
    expect(buildResultsHeading({ kind: "category", label: "Boat cruises" })).toBe("Boat cruises");
    expect(buildResultsHeading({ kind: "query", label: "sunset" })).toBe("Results for “sunset”");
  });
});

describe("formatters", () => {
  it("formats a result count", () => {
    expect(formatResultsCount(undefined)).toBe("");
    expect(formatResultsCount(1)).toBe("(1 result)");
    expect(formatResultsCount(50)).toBe("(50 results)");
  });
  it("formats a date range, a single day and open-ended prices", () => {
    expect(formatDateRange({ start: new Date(2030, 10, 12), end: new Date(2030, 10, 21) })).toBe("12 Nov – 21 Nov");
    expect(formatDateRange({ start: new Date(2030, 10, 12), end: new Date(2030, 10, 12) })).toBe("12 Nov");
    expect(formatPriceRange({ min: null, max: 10000 })).toBe("Under ₦10,000");
    expect(formatPriceRange({ min: 50000, max: null })).toBe("Over ₦50,000");
    expect(formatPriceRange({ min: 10000, max: 25000 })).toBe("₦10,000 – ₦25,000");
  });
  it("names what the footer counts after the chosen type", () => {
    expect(resultsNoun(EMPTY_FILTERS, 50)).toBe("results");
    expect(resultsNoun(withFilters({ types: ["events"] }), 12)).toBe("events");
    expect(resultsNoun(withFilters({ types: ["experiences"] }), 1)).toBe("experience");
    expect(resultsNoun(withFilters({ types: ["experiences", "events"] }), 5)).toBe("results");
  });
});

describe("activeType", () => {
  it("is one type, or none when neither or both are chosen", () => {
    expect(activeType(EMPTY_FILTERS)).toBeNull();
    expect(activeType(withFilters({ types: ["events"] }))).toBe("events");
    expect(activeType(withFilters({ types: ["events", "experiences"] }))).toBeNull();
  });
});

describe("buildRowChips", () => {
  it("lists Dates then experience and event categories mixed by popularity, nothing else", () => {
    const l = labels(EMPTY_FILTERS);
    expect(l.slice(0, 5)).toEqual(["Dates", "Local food & drinks", "Music & live shows", "Culture & history", "Parties & nightlife"]);
    expect(l).not.toContain("Time of day");
    expect(l).not.toContain("Price");
  });

  it("puts selected categories first, newest first, and keeps the rest in their slots", () => {
    const chips = buildRowChips(withFilters({ categories: ["culture-history", "local-food-drinks"] }), { tookQuiz: false });
    expect(chips.slice(0, 2)).toMatchObject([{ slug: "culture-history", selected: true }, { slug: "local-food-drinks", selected: true }]);
    // A selected category isn't also listed with the unselected ones.
    expect(labels(withFilters({ categories: ["culture-history"] })).filter((l) => l === "Culture & history")).toHaveLength(1);
  });

  it("never puts the taste-quiz prompt in the row", () => {
    const f = withFilters({ categories: ["local-food-drinks"] });
    expect(buildRowChips(f, { tookQuiz: false }).every((c) => c.kind !== ("unlock" as string))).toBe(true);
    expect(labels(f).join(" ")).not.toMatch(/taste quiz/i);
  });

  it("puts the quiz taker's own categories first when the row shows categories (events)", () => {
    const chips = buildRowChips(withFilters({ types: ["events"] }), { tookQuiz: true }).filter((c) => c.kind === "category");
    expect(chips.slice(0, 2).map((c) => c.label)).toEqual(["Music & live shows", "Parties & nightlife"]);
  });

  it("after the quiz, shows the subcategories as the only filters to pick from, not the categories", () => {
    const chips = buildRowChips(EMPTY_FILTERS, { tookQuiz: true });
    expect(chips.filter((c) => c.kind === "category")).toEqual([]);
    expect(chips.filter((c) => c.kind === "subcategory").map((c) => c.label)).toEqual(SUBCATEGORIES.map((s) => s.label));
  });

  it("puts a selected subcategory first, on its own and dark, without needing its category", () => {
    const f = withFilters({ subcategories: ["cafes-coffee-culture"] });
    const chips = buildRowChips(f, { tookQuiz: true });
    expect(chips[0]).toMatchObject({ kind: "subcategory", label: "Cafés & coffee culture", selected: true });
    expect(chips.filter((c) => c.label === "Cafés & coffee culture")).toHaveLength(1);
  });

  it("keeps a selected category as an active chip after the quiz, followed by selected subcategories", () => {
    const f = withFilters({ categories: ["local-food-drinks"], subcategories: ["cafes-coffee-culture"] });
    expect(labels(f, true).slice(0, 2)).toEqual(["Local food & drinks", "Cafés & coffee culture"]);
  });

  it("without the quiz, only categories: never subcategories", () => {
    // Two categories keep the general row (one experience category on its own narrows it; see below).
    const f = withFilters({ categories: ["local-food-drinks", "culture-history"], subcategories: ["cafes-coffee-culture"] });
    const chips = buildRowChips(f, { tookQuiz: false });
    expect(chips.some((c) => c.kind === "subcategory")).toBe(false);
    expect(chips.filter((c) => c.kind === "category").length).toBeGreaterThan(5);
  });

  it("keeps categories to pick from when only events are shown, as they have no subcategories", () => {
    const chips = buildRowChips(withFilters({ types: ["events"] }), { tookQuiz: true });
    expect(chips.some((c) => c.kind === "subcategory")).toBe(false);
    expect(chips.some((c) => c.kind === "category")).toBe(true);
  });

  it("limits the row to the chosen type's categories and adds its dropdowns", () => {
    const events = buildRowChips(withFilters({ types: ["events"] }), { tookQuiz: false });
    expect(events.filter((c) => c.kind === "category").every((c) => c.kind === "category" && c.slug !== "local-food-drinks")).toBe(true);
    expect(labels(withFilters({ types: ["events"] }))).toEqual(expect.arrayContaining(["Events", "Dates", "Age limit", "Music & live shows"]));
    const experiences = labels(withFilters({ types: ["experiences"] }));
    expect(experiences).toEqual(expect.arrayContaining(["Experiences", "Duration", "Languages"]));
    expect(experiences).not.toContain("Age limit");
  });

  it("shows active chips with their values before the unselected dropdowns", () => {
    const f = withFilters({
      types: ["experiences"],
      dateRange: { start: new Date(2030, 10, 12), end: new Date(2030, 10, 21) },
      price: { min: null, max: 15000 },
      timeOfDay: "morning",
    });
    expect(labels(f).slice(0, 5)).toEqual(["Experiences", "12 Nov – 21 Nov", "Under ₦15,000", "Morning", "Duration"]);
  });
});

describe("toggleType", () => {
  it("drops the other type's filters and says how many it cleared", () => {
    const f = withFilters({
      types: ["experiences"],
      duration: "half_day",
      languages: ["English"],
      groups: { fitness: ["easy"] },
      flags: { verifiedHost: true },
    });
    const result = toggleType(f, "experiences");
    expect(result.filters.types).toEqual([]);
    expect(result.filters.duration).toBeNull();
    expect(result.filters.languages).toEqual([]);
    expect(result.filters.groups.fitness).toBeUndefined();
    expect(result.filters.flags.verifiedHost).toBeUndefined();
    expect(result.cleared).toBe(4);
  });

  it("removes categories of the other kind when a type is chosen, and their subcategories", () => {
    const f = withFilters({
      categories: ["local-food-drinks", "music-live-shows"],
      subcategories: ["cafes-coffee-culture"],
    });
    const result = toggleType(f, "events");
    expect(result.filters.categories).toEqual(["music-live-shows"]);
    expect(result.filters.subcategories).toEqual([]);
    expect(result.cleared).toBe(2);
  });

  it("keeps everything when both types are chosen", () => {
    const f = withFilters({ types: ["events"], categories: ["music-live-shows"] });
    const result = toggleType(f, "experiences");
    expect(result.filters.types).toEqual(["events", "experiences"]);
    expect(result.filters.categories).toEqual(["music-live-shows"]);
  });
});

describe("countActiveFilters", () => {
  it("counts every filter that's on, categories and subcategories included", () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(
      countActiveFilters(
        withFilters({
          types: ["experiences"],
          categories: ["local-food-drinks"],
          subcategories: ["cafes-coffee-culture"],
          dateRange: { start: new Date(2030, 0, 1), end: null },
          price: { min: 0, max: 5000 },
          timeOfDay: "morning",
          duration: "half_day",
          languages: ["English", "Igbo"],
          groups: { area: ["Lekki"] },
          flags: { verifiedHost: true },
          groupSize: 4,
        }),
      ),
    ).toBe(12);
  });

  it("doesn't count Hide sold out while it's on by default", () => {
    expect(countActiveFilters(withFilters({ types: ["events"], flags: { hideSoldOut: true } }))).toBe(1);
  });
});

describe("toExperienceFilters", () => {
  it("maps the state to listing params, newest subcategory first", () => {
    expect(
      toExperienceFilters(
        withFilters({
          categories: ["local-food-drinks"],
          subcategories: ["cafes-coffee-culture"],
          price: { min: 10000, max: 25000 },
          duration: "2_to_4h",
          timeOfDay: "evening",
        }),
      ),
    ).toEqual({
      date: undefined,
      interest: "cafes-coffee-culture",
      price_min: 10000,
      price_max: 25000,
      duration_min: 120,
      duration_max: 240,
      time_of_day: "night",
    });
  });

  it("treats Free as a zero price ceiling", () => {
    expect(toExperienceFilters(withFilters({ free: true }))).toMatchObject({ price_max: 0 });
  });
});

describe("buildPanel", () => {
  it("shows both category groups and the Choose-a-type hint when no type is chosen", () => {
    const panel = buildPanel(EMPTY_FILTERS, { tookQuiz: false });
    expect(panel.categoryGroups.map((g) => g.title)).toEqual(["Experiences", "Events"]);
    expect(panel.typeSection).toBeNull();
    expect(panel.showQuizPrompt).toBe(true);
    expect(panel.featured.map((f) => f.label)).toEqual(["Tonight", "This weekend", "Free", "Under ₦15,000"]);
  });

  it("shows one category group and the type's own filters once a type is chosen", () => {
    const experiences = buildPanel(withFilters({ types: ["experiences"] }), { tookQuiz: false });
    expect(experiences.categoryGroups).toHaveLength(1);
    expect(experiences.typeSection?.title).toBe("Experiences");
    const ids = experiences.typeSection?.blocks.flatMap((b) => (b.kind === "group" ? [b.group.id] : [])) ?? [];
    expect(ids).toEqual(["booking", "fitness", "included", "style", "languages", "duration"]);
  });

  it("shows Genre on Events only once Music or Parties is selected", () => {
    const ids = (f: ResultsFilters) =>
      buildPanel(f, { tookQuiz: false }).typeSection?.blocks.flatMap((b) => (b.kind === "group" ? [b.group.id] : [])) ?? [];
    expect(ids(withFilters({ types: ["events"] }))).toEqual(["seating"]);
    expect(ids(withFilters({ types: ["events"], categories: ["music-live-shows"] }))).toEqual(["genre", "seating"]);
  });

  it("greys options with no matches", () => {
    const panel = buildPanel(withFilters({ types: ["experiences"] }), { tookQuiz: false });
    const languages = panel.typeSection?.blocks.find((b) => b.kind === "group" && b.group.id === "languages");
    expect(languages?.kind === "group" && languages.group.options.find((o) => o.value === "Hausa")?.disabled).toBe(true);
  });

  it("after the quiz, swaps the quiz prompt and the categories for the subcategories alone, and adds Picked for your taste", () => {
    const panel = buildPanel(withFilters({ subcategories: ["cafes-coffee-culture"] }), { tookQuiz: true });
    expect(panel.showQuizPrompt).toBe(false);
    expect(panel.featured[0].label).toBe("Picked for your taste");
    expect(panel.categoryGroups).toEqual([]);
    expect(panel.subcategories).toHaveLength(SUBCATEGORIES.length);
    expect(panel.subcategories?.find((s) => s.label === "Cafés & coffee culture")?.selected).toBe(true);
    expect(panel.subcategories?.find((s) => s.label === "Hiking & trails")?.selected).toBe(false);
  });

  it("before the quiz there are only categories, never subcategories", () => {
    const panel = buildPanel(withFilters({ categories: ["local-food-drinks"] }), { tookQuiz: false });
    expect(panel.subcategories).toBeNull();
    expect(panel.categoryGroups.length).toBeGreaterThan(0);
  });

  it("keeps the event categories after the quiz when only events are chosen, as events have no subcategories", () => {
    const panel = buildPanel(withFilters({ types: ["events"] }), { tookQuiz: true });
    expect(panel.subcategories).toBeNull();
    expect(panel.categoryGroups).toHaveLength(1);
  });

  it("defaults Hide sold out on for Events", () => {
    const panel = buildPanel(withFilters({ types: ["events"] }), { tookQuiz: false });
    const flags = panel.typeSection?.blocks.find((b) => b.kind === "flags");
    expect(flags?.kind === "flags" && flags.items.find((i) => i.id === "hideSoldOut")?.on).toBe(true);
  });
});

describe("dates and times the API takes", () => {
  it("sends one day as `date`, and a longer range not at all yet", () => {
    const day = new Date(2030, 5, 1);
    expect(toExperienceFilters(withFilters({ dateRange: { start: day, end: day } })).date).toBe("2030-06-01");
    expect(toExperienceFilters(withFilters({ dateRange: { start: day, end: new Date(2030, 5, 3) } })).date).toBeUndefined();
  });

  it("sends a group size above one as `guests`", () => {
    expect(toExperienceFilters(withFilters({ groupSize: 4 })).guests).toBe(4);
    expect(toExperienceFilters(withFilters({ groupSize: 1 })).guests).toBeUndefined();
  });

  it("maps the finer times of day onto the day and night listings store", () => {
    const sent = (timeOfDay: ResultsFilters["timeOfDay"]) => toExperienceFilters(withFilters({ timeOfDay })).time_of_day;
    expect([sent("morning"), sent("afternoon"), sent("evening"), sent("late_night")]).toEqual(["day", "day", "night", "night"]);
  });

  it("reads a results link's dates", () => {
    const first = new Date(2030, 5, 1);
    expect(dateRangeFromLink("2030-06-01")).toEqual({ start: first, end: first });
    expect(dateRangeFromLink("2030-06-01", "2030-06-03")).toEqual({ start: first, end: new Date(2030, 5, 3) });
    expect(dateRangeFromLink("2030-06-01", "2030-05-01")).toEqual({ start: first, end: first });
    expect(dateRangeFromLink("not-a-day")).toEqual({ start: null, end: null });
    expect(dateRangeFromLink()).toEqual({ start: null, end: null });
  });
});

describe("while events are off", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_EVENTS_ENABLED", ""));

  it("offers only experience categories in the row", () => {
    const l = labels(EMPTY_FILTERS);
    expect(l.slice(0, 3)).toEqual(["Dates", "Local food & drinks", "Culture & history"]);
    expect(l).not.toContain("Music & live shows");
    expect(l).not.toContain("Parties & nightlife");
  });

  it("drops the Events type and the event categories from the panel", () => {
    const panel = buildPanel(EMPTY_FILTERS, { tookQuiz: false });
    expect(panel.types.map((t) => t.label)).toEqual(["Experiences"]);
    expect(panel.categoryGroups).toHaveLength(1);
    expect(panel.categoryGroups[0].title).toBeNull();
    expect(panel.categoryGroups[0].items.every((c) => c.kind === "experiences")).toBe(true);
  });

  it("drops an Events type that's already in the filters, with its event-only filters", () => {
    const filters = normalizeFilters(
      withFilters({ types: ["events"], groups: { seating: ["seated"] }, flags: { earlyBird: true } }),
    );
    expect(filters.types).toEqual([]);
    expect(filters.groups).toEqual({});
    expect(filters.flags).toEqual({});
    expect(labels(filters)).not.toContain("Events");
  });

  it("counts Picked for your taste as on with only its experience categories", () => {
    const panel = buildPanel(withFilters({ categories: ["local-food-drinks", "culture-history", "art-creativity"] }), { tookQuiz: true });
    expect(panel.featured[0]).toMatchObject({ id: "pickedForYou", selected: true });
  });
});

describe("with one experience category picked", () => {
  const food = withFilters({ categories: ["local-food-drinks"] });

  it("shows that category, its own subcategories, then Dates, Time of day and Price: no other category", () => {
    expect(labels(food, true)).toEqual([
      "Local food & drinks",
      "Street food & markets",
      "Cafés & coffee culture",
      "Bars & nightlife drinks",
      "Dates",
      "Time of day",
      "Price",
    ]);
    expect(buildRowChips(food, { tookQuiz: true })[0]).toMatchObject({ kind: "category", selected: true });
  });

  it("moves a picked subcategory next to the category, newest first", () => {
    const f = withFilters({ categories: ["local-food-drinks"], subcategories: ["bars-nightlife-drinks", "street-food-markets"] });
    const chips = buildRowChips(f, { tookQuiz: true });
    expect(chips.slice(0, 4)).toMatchObject([
      { kind: "category", slug: "local-food-drinks" },
      { kind: "subcategory", slug: "bars-nightlife-drinks", selected: true },
      { kind: "subcategory", slug: "street-food-markets", selected: true },
      { kind: "subcategory", slug: "cafes-coffee-culture", selected: false },
    ]);
  });

  it("before the quiz leaves subcategories out of the row, with no quiz chip either", () => {
    expect(labels(food, false)).toEqual(["Local food & drinks", "Dates", "Time of day", "Price"]);
    expect(subcategoriesUnlocked(false)).toBe(false);
    expect(subcategoriesUnlocked(true)).toBe(true);
  });

  it("shows the values of Dates, Time of day and Price once set, dark", () => {
    const f = withFilters({
      categories: ["local-food-drinks"],
      dateRange: { start: new Date(2030, 10, 12), end: new Date(2030, 10, 12) },
      timeOfDay: "evening",
      free: true,
    });
    expect(buildRowChips(f, { tookQuiz: false }).slice(1)).toMatchObject([
      { id: "dates", label: "12 Nov", active: true },
      { id: "timeOfDay", label: "Evening", active: true },
      { id: "price", label: "Free", active: true },
    ]);
  });

  it("reads the subcategories from the taxonomy it's given", () => {
    const taxonomy = mergeTaxonomy([
      { slug: "local-food-drinks", text: "Local food & drinks", children: [{ slug: "supper-clubs", text: "Supper clubs" }] },
    ]);
    expect(labels(food, true)).not.toContain("Supper clubs");
    const chips = buildRowChips(food, { tookQuiz: true, taxonomy });
    expect(chips.map((c) => c.label)).toContain("Supper clubs");
  });

  it("keeps the general row for an event category or several categories", () => {
    expect(labels(withFilters({ categories: ["music-live-shows"] })).length).toBeGreaterThan(10);
    expect(labels(withFilters({ categories: ["local-food-drinks", "art-creativity"] })).length).toBeGreaterThan(10);
  });

  it("titles the page with the category and the city", () => {
    expect(buildFocusHeading("Local food & drinks")).toBe("Local food & drinks in Lagos");
    expect(buildFocusHeading("Nature & outdoors", "Abuja")).toBe("Nature & outdoors in Abuja");
  });

  it("in the panel, swaps Type and Category for this category's subcategories, with Experiences' filters on", () => {
    const panel = buildPanel(withFilters({ categories: ["culture-history"], subcategories: ["museums-heritage-sites"] }), { tookQuiz: true });
    expect(panel.focus?.label).toBe("Culture & history");
    expect(panel.focus?.subcategories?.map((s) => s.label)).toEqual([
      "Museums & heritage sites",
      "Local traditions & festivals",
      "Historic neighbourhoods & landmarks",
    ]);
    expect(panel.focus?.subcategories?.[0].selected).toBe(true);
    expect(panel.focus?.otherCategories.some((c) => c.slug === "culture-history")).toBe(false);
    expect(panel.focus?.otherCategories).toHaveLength(13);
    expect(panel.typeSection?.title).toBe("Experiences");
    expect(panel.featured.map((f) => f.id)).not.toContain("pickedForYou");
  });

  it("in the panel, locks the subcategories behind the quiz", () => {
    expect(buildPanel(food, { tookQuiz: false }).focus?.subcategories).toBeNull();
    expect(buildPanel(EMPTY_FILTERS, { tookQuiz: true }).focus).toBeNull();
  });
});

describe("changeCategory", () => {
  it("keeps price, area, time of day and dates, and clears the old category's subcategories", () => {
    const day = new Date(2030, 5, 1);
    const f = withFilters({
      categories: ["local-food-drinks"],
      subcategories: ["cafes-coffee-culture", "street-food-markets"],
      price: { min: null, max: 15000 },
      timeOfDay: "morning",
      dateRange: { start: day, end: day },
      groups: { area: ["Lekki"] },
    });
    const { filters, cleared } = changeCategory(f, "nature-outdoors");
    expect(filters.categories).toEqual(["nature-outdoors"]);
    expect(filters.subcategories).toEqual([]);
    expect(filters.price).toEqual({ min: null, max: 15000 });
    expect(filters.timeOfDay).toBe("morning");
    expect(filters.dateRange.start).toEqual(day);
    expect(filters.groups.area).toEqual(["Lekki"]);
    expect(cleared).toBe(2);
  });

  it("clears the other type's filters too", () => {
    const f = withFilters({ categories: ["local-food-drinks"], groups: { seating: ["seated"] } });
    const { filters, cleared } = changeCategory(f, "art-creativity");
    expect(filters.groups.seating).toBeUndefined();
    expect(cleared).toBe(1);
  });
});

describe("normalizeFilters with the taxonomy", () => {
  it("keeps subcategories the API knows even when the catalogue doesn't", () => {
    const f = withFilters({ subcategories: ["supper-clubs"] });
    expect(normalizeFilters(f).subcategories).toEqual([]);
    expect(normalizeFilters(f, new Set(["supper-clubs"])).subcategories).toEqual(["supper-clubs"]);
  });
});
