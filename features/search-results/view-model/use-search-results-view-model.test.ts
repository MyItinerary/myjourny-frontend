import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useSearchResultsViewModel } from "./use-search-results-view-model";

let audience = "guest";
const rememberQuizReturn = vi.hoisted(() => vi.fn());
vi.mock("@/features/taste-quiz-cta", () => ({
  useTasteQuizAudience: () => audience,
  useTasteQuizCtaViewModel: () => ({ visible: audience !== "taken", href: "/onboarding" }),
  rememberQuizReturn,
}));

const nav = vi.hoisted(() => ({ pathname: "/cities/lagos", replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  usePathname: () => nav.pathname,
}));

/** Where the page is, as the view-model reads the link from the window. */
function goTo(path: string) {
  nav.pathname = path.split("?")[0];
  window.history.replaceState({}, "", path);
}

// GET /categories?tree=true: the API's taxonomy, here with a subcategory the catalogue doesn't have.
const API_CATEGORIES = [
  {
    id: 17,
    parent_id: null,
    slug: "local-food-drinks",
    text: "Local food & drinks",
    category_type: "interest",
    is_active: true,
    children: [
      { id: 24, parent_id: 17, slug: "street-food-markets", text: "Street food & markets", category_type: "interest", is_active: true },
      { id: 90, parent_id: 17, slug: "supper-clubs", text: "Supper clubs", category_type: "interest", is_active: true },
    ],
  },
];

function mockApi(onFilter?: (params: URLSearchParams) => void) {
  server.use(
    http.get(apiUrl("/categories"), () => HttpResponse.json(API_CATEGORIES)),
    http.get(apiUrl("/experiences/filter"), ({ request }) => {
      onFilter?.(new URL(request.url).searchParams);
      return HttpResponse.json({
        items: [{ id: "exp-1", title: "Kayaking", city: "Lagos", duration_minutes: 60, rating: 4, price_from: 10000, currency: "NGN" }],
        total: 50,
        page: 1,
        limit: 16,
        total_pages: 1,
      });
    }),
  );
}

function setup(quiz: "guest" | "taken" = "guest") {
  audience = quiz;
  return renderHookWithProviders(() =>
    useSearchResultsViewModel({ subject: { kind: "city", label: "Lagos" }, city: "Lagos" }),
  );
}

// These cases cover events too; the events-off cases switch the flag back off.
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_EVENTS_ENABLED", "true");
  nav.replace.mockClear();
  nav.push.mockClear();
  rememberQuizReturn.mockClear();
  goTo("/cities/lagos");
});
afterEach(() => vi.unstubAllEnvs());

describe("useSearchResultsViewModel", () => {
  it("words the heading from the search and shows the count once loaded", async () => {
    mockApi();
    const { result } = setup();

    expect(result.current.heading).toBe("Things to do in Lagos");
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.countLabel).toBe("(50 results)");
    expect(result.current.footerLabel).toBe("Show 50 results");
    expect(result.current.items).toHaveLength(1);
  });

  it("lists selected categories newest first and counts them in the badge", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleCategory("local-food-drinks"));
    act(() => result.current.toggleCategory("music-live-shows"));

    expect(result.current.filters.categories).toEqual(["music-live-shows", "local-food-drinks"]);
    expect(result.current.filterCount).toBe(2);
    expect(result.current.rowChips[0]).toMatchObject({ slug: "music-live-shows", selected: true });

    // Back to one experience category: that's what the results are about now, not a filter on the badge.
    act(() => result.current.toggleCategory("music-live-shows"));
    expect(result.current.filterCount).toBe(0);
    expect(result.current.focus).toEqual({ slug: "local-food-drinks", label: "Local food & drinks" });
  });

  it("sends the filters to the listing and refetches", async () => {
    const seen: URLSearchParams[] = [];
    mockApi((p) => seen.push(p));
    const { result } = setup();
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    act(() => result.current.setPrice({ min: 10000, max: 25000 }));
    act(() => result.current.toggleOption("duration", "2_to_4h"));

    await waitFor(() => {
      const last = seen[seen.length - 1];
      expect(last.get("price_min")).toBe("10000");
      expect(last.get("price_max")).toBe("25000");
      expect(last.get("duration_min")).toBe("120");
      expect(last.get("duration_max")).toBe("240");
      expect(last.get("city")).toBe("Lagos");
    });
  });

  it("lists a category page's own category until a chip in the row replaces it", async () => {
    const seen: URLSearchParams[] = [];
    mockApi((p) => seen.push(p));
    const { result } = renderHookWithProviders(() =>
      useSearchResultsViewModel({ subject: { kind: "category", label: "Boat cruises" }, interest: "boat-cruises" }),
    );

    expect(result.current.heading).toBe("Boat cruises");
    await waitFor(() => expect(seen.at(-1)?.get("interest")).toBe("boat-cruises"));

    act(() => result.current.toggleCategory("local-food-drinks"));
    await waitFor(() => expect(seen.at(-1)?.get("interest")).toBe("local-food-drinks"));
  });

  it("sets a date range with two taps and applies it on Apply", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleDropdown("dates"));
    expect(result.current.openDropdown).toBe("dates");

    act(() => result.current.pickDate(new Date(2030, 10, 12)));
    expect(result.current.draftRange.end).toBeNull();
    // Nothing is applied until Apply.
    expect(result.current.filters.dateRange.start).toBeNull();

    act(() => result.current.pickDate(new Date(2030, 10, 21)));
    expect(result.current.draftRange).toEqual({ start: new Date(2030, 10, 12), end: new Date(2030, 10, 21) });

    act(() => result.current.applyDates());
    expect(result.current.filters.dateRange).toEqual({ start: new Date(2030, 10, 12), end: new Date(2030, 10, 21) });
    expect(result.current.openDropdown).toBeNull();
    expect(result.current.filterCount).toBe(1);
  });

  it("treats the same date twice as one day and an earlier second tap as a new start", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.pickDate(new Date(2030, 10, 12)));
    act(() => result.current.pickDate(new Date(2030, 10, 12)));
    expect(result.current.draftRange).toEqual({ start: new Date(2030, 10, 12), end: new Date(2030, 10, 12) });

    act(() => result.current.pickDate(new Date(2030, 10, 20)));
    act(() => result.current.pickDate(new Date(2030, 10, 15)));
    expect(result.current.draftRange).toEqual({ start: new Date(2030, 10, 15), end: null });
  });

  it("toggles single-choice filters, multi-choice languages and generic chip groups", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleOption("timeOfDay", "evening"));
    expect(result.current.filters.timeOfDay).toBe("evening");
    act(() => result.current.toggleOption("timeOfDay", "evening"));
    expect(result.current.filters.timeOfDay).toBeNull();

    act(() => result.current.toggleOption("languages", "English"));
    act(() => result.current.toggleOption("languages", "Igbo"));
    expect(result.current.filters.languages).toEqual(["English", "Igbo"]);

    act(() => result.current.toggleOption("area", "Lekki"));
    expect(result.current.filters.groups.area).toEqual(["Lekki"]);
    act(() => result.current.toggleOption("area", "Lekki"));
    expect(result.current.filters.groups.area).toEqual([]);
  });

  it("choosing a type shows its filters; clearing it removes them and says so", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleType("experiences"));
    expect(result.current.panel.typeSection?.title).toBe("Experiences");
    expect(result.current.footerLabel).toBe("Show results");

    act(() => result.current.toggleOption("duration", "half_day"));
    act(() => result.current.toggleOption("languages", "Yoruba"));
    act(() => result.current.setGroupSize(4));
    expect(result.current.filterCount).toBe(4);

    act(() => result.current.clearChip("type"));
    expect(result.current.filters.types).toEqual([]);
    expect(result.current.filters.duration).toBeNull();
    expect(result.current.filters.languages).toEqual([]);
    expect(result.current.filters.groupSize).toBe(1);
    expect(result.current.clearedNote).toBe(3);
    expect(result.current.panel.typeSection).toBeNull();

    // The note goes away with the next change.
    act(() => result.current.toggleOption("area", "Yaba"));
    expect(result.current.clearedNote).toBeNull();
  });

  it("sets flags and keeps the group size between 1 and 50", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleType("events"));
    act(() => result.current.setFlag("studentDiscount", true));
    expect(result.current.filterCount).toBe(2);
    act(() => result.current.setGroupSize(0));
    expect(result.current.filters.groupSize).toBe(1);
    act(() => result.current.setGroupSize(99));
    expect(result.current.filters.groupSize).toBe(50);
  });

  it("clears every filter at once", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleCategory("local-food-drinks"));
    act(() => result.current.setPrice({ min: null, max: 10000 }));
    act(() => result.current.toggleOption("timeOfDay", "morning"));
    // The picked category isn't counted as a filter.
    expect(result.current.filterCount).toBe(2);

    act(() => result.current.clearAll());
    expect(result.current.hasActiveFilters).toBe(false);
    expect(result.current.filters.price.max).toBeNull();
    // Clear all keeps the category; its X is what removes it.
    expect(result.current.filters.categories).toEqual(["local-food-drinks"]);
  });

  it("applies the featured picks and shows price and dates in the row", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleUnder15k());
    expect(result.current.panel.featured.find((f) => f.id === "under15k")?.selected).toBe(true);
    expect(result.current.rowChips.find((c) => c.kind === "active" && c.id === "price")).toMatchObject({ label: "Under ₦15,000" });
    act(() => result.current.toggleUnder15k());
    expect(result.current.filterCount).toBe(0);

    act(() => result.current.toggleFree());
    expect(result.current.filters.free).toBe(true);
    expect(result.current.rowChips.find((c) => c.kind === "active" && c.id === "price")).toMatchObject({ label: "Free" });

    act(() => result.current.pickThisWeekend());
    expect(result.current.panel.featured.find((f) => f.id === "weekend")?.selected).toBe(true);
    act(() => result.current.pickThisWeekend());
    expect(result.current.filters.dateRange.start).toBeNull();

    act(() => result.current.pickTonight());
    expect(result.current.panel.featured.find((f) => f.id === "tonight")?.selected).toBe(true);
  });

  it("without the quiz: no subcategories and no quiz chip in the row, the prompt stays in the panel", () => {
    mockApi();
    const { result } = setup("guest");

    act(() => result.current.toggleCategory("local-food-drinks"));
    expect(result.current.rowChips.some((c) => c.kind === "subcategory")).toBe(false);
    expect(result.current.rowChips.map((c) => c.kind)).not.toContain("unlock");
    expect(result.current.panel.showQuizPrompt).toBe(true);
    expect(result.current.quizHref).toBe("/onboarding");
  });

  it("with the quiz: subcategories are the row's filters and are picked on their own", () => {
    mockApi();
    const { result } = setup("taken");

    expect(result.current.rowChips.some((c) => c.kind === "category")).toBe(false);
    act(() => result.current.toggleSubcategory("cafes-coffee-culture"));
    expect(result.current.filters.subcategories).toEqual(["cafes-coffee-culture"]);
    expect(result.current.filters.categories).toEqual([]);
    expect(result.current.rowChips[0]).toMatchObject({ kind: "subcategory", slug: "cafes-coffee-culture", selected: true });
    expect(result.current.filterCount).toBe(1);

    // A category picked in the panel doesn't tie the subcategory to it.
    act(() => result.current.toggleCategory("local-food-drinks"));
    act(() => result.current.toggleCategory("local-food-drinks"));
    expect(result.current.filters.subcategories).toEqual(["cafes-coffee-culture"]);

    act(() => result.current.toggleSubcategory("cafes-coffee-culture"));
    expect(result.current.filters.subcategories).toEqual([]);
  });

  it("picks the quiz taker's own categories with Picked for your taste", () => {
    mockApi();
    const { result } = setup("taken");

    act(() => result.current.togglePickedForYou());
    expect(result.current.filters.categories).toHaveLength(5);
    expect(result.current.panel.featured[0].selected).toBe(true);

    act(() => result.current.togglePickedForYou());
    expect(result.current.filters.categories).toEqual([]);
  });

  it("opens and closes the filters panel, closing any dropdown first", () => {
    mockApi();
    const { result } = setup();

    act(() => result.current.toggleDropdown("dates"));
    act(() => result.current.openPanel());
    expect(result.current.panelOpen).toBe(true);
    expect(result.current.openDropdown).toBeNull();

    act(() => result.current.closePanel());
    expect(result.current.panelOpen).toBe(false);
  });

  it("starts from the dates in the results link and asks for that day", async () => {
    const calls: URLSearchParams[] = [];
    mockApi((params) => calls.push(params));
    audience = "guest";
    const { result } = renderHookWithProviders(() =>
      useSearchResultsViewModel({ subject: { kind: "city", label: "Lagos" }, city: "Lagos", date: "2030-06-01" }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(calls.at(-1)?.get("date")).toBe("2030-06-01");
    expect(result.current.filters.dateRange.start).toEqual(new Date(2030, 5, 1));
    expect(result.current.filterCount).toBe(1);
  });

  it("follows new dates in the link while the page stays open", async () => {
    mockApi();
    audience = "guest";
    const { result, rerender } = renderHookWithProviders(
      ({ date }: { date: string }) =>
        useSearchResultsViewModel({ subject: { kind: "city", label: "Lagos" }, city: "Lagos", date }),
      { initialProps: { date: "2030-06-01" } },
    );

    rerender({ date: "2030-07-09" });
    await waitFor(() => expect(result.current.filters.dateRange.start).toEqual(new Date(2030, 6, 9)));
  });

  it("starts from the guests in the results link and asks for listings that fit them", async () => {
    const calls: URLSearchParams[] = [];
    mockApi((params) => calls.push(params));
    audience = "guest";
    const { result } = renderHookWithProviders(() =>
      useSearchResultsViewModel({ subject: { kind: "city", label: "Lagos" }, city: "Lagos", guests: "4", children: true }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(calls.at(-1)?.get("guests")).toBe("4");
    expect(calls.at(-1)?.get("children")).toBe("true");
    expect(result.current.filters.groupSize).toBe(4);
  });

  it("leaves the group size alone when the link names one guest or none", async () => {
    const calls: URLSearchParams[] = [];
    mockApi((params) => calls.push(params));
    audience = "guest";
    const { result } = renderHookWithProviders(() =>
      useSearchResultsViewModel({ subject: { kind: "city", label: "Lagos" }, city: "Lagos", guests: "1" }),
    );

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(calls.at(-1)?.has("guests")).toBe(false);
    expect(calls.at(-1)?.has("children")).toBe(false);
    expect(result.current.filters.groupSize).toBe(1);
  });

  it("follows new guests in the link while the page stays open", async () => {
    mockApi();
    audience = "guest";
    const { result, rerender } = renderHookWithProviders(
      ({ guests }: { guests: string }) =>
        useSearchResultsViewModel({ subject: { kind: "city", label: "Lagos" }, city: "Lagos", guests }),
      { initialProps: { guests: "2" } },
    );

    rerender({ guests: "6" });
    await waitFor(() => expect(result.current.filters.groupSize).toBe(6));
  });

  it("gives the API's reason when the listing fails, and isn't empty", async () => {
    server.use(
      http.get(apiUrl("/experiences/filter"), () =>
        HttpResponse.json({ detail: "Pick today or a later date." }, { status: 400 }),
      ),
    );
    const { result } = setup();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.errorMessage).toBe("Pick today or a later date.");
    expect(result.current.isEmpty).toBe(false);
    expect(result.current.countLabel).toBe("(Failed to load)");
  });
});

describe("useSearchResultsViewModel with a category picked", () => {
  function categoryPage(slug: string, opts: { quiz?: "guest" | "taken"; subcategoryParams?: string[]; categoryParams?: string[] } = {}) {
    audience = opts.quiz ?? "guest";
    return renderHookWithProviders(() =>
      useSearchResultsViewModel({
        subject: { kind: "category", label: "Local food & drinks" },
        interest: slug,
        subcategoryParams: opts.subcategoryParams,
        categoryParams: opts.categoryParams,
      }),
    );
  }

  it("leads the row with the category and its subcategories only, then Dates, Time of day and Price", async () => {
    mockApi();
    goTo("/categories/local-food-drinks");
    const { result } = categoryPage("local-food-drinks", { quiz: "taken" });

    await waitFor(() => expect(result.current.rowChips.some((c) => c.kind === "subcategory" && c.slug === "supper-clubs")).toBe(true));
    expect(result.current.rowChips.map((c) => c.label)).toEqual([
      "Local food & drinks",
      "Street food & markets",
      "Cafés & coffee culture",
      "Bars & nightlife drinks",
      "Supper clubs",
      "Dates",
      "Time of day",
      "Price",
    ]);
    // No other category is offered while one is picked.
    expect(result.current.rowChips.filter((c) => c.kind === "category")).toHaveLength(1);
    expect(result.current.filterCount).toBe(0);
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("titles the page '{Category} in Lagos' and shows the count only once it's real", async () => {
    mockApi();
    goTo("/categories/local-food-drinks");
    const { result } = categoryPage("local-food-drinks");

    expect(result.current.heading).toBe("Local food & drinks in Lagos");
    expect(result.current.countLabel).toBe("");
    await waitFor(() => expect(result.current.countLabel).toBe("(50 results)"));
  });

  it("shows no count, not 'Failed to load', when the listing fails", async () => {
    server.use(
      http.get(apiUrl("/categories"), () => HttpResponse.json(API_CATEGORIES)),
      http.get(apiUrl("/experiences/filter"), () => HttpResponse.json({ detail: "Down" }, { status: 500 })),
    );
    goTo("/categories/local-food-drinks");
    const { result } = categoryPage("local-food-drinks");

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.countLabel).toBe("");
  });

  it("without the quiz keeps subcategories out of the row and has the panel offer the quiz", () => {
    mockApi();
    goTo("/categories/local-food-drinks");
    const { result } = categoryPage("local-food-drinks", { quiz: "guest" });

    expect(result.current.rowChips.map((c) => c.label)).toEqual(["Local food & drinks", "Dates", "Time of day", "Price"]);
    expect(result.current.panel.focus?.subcategories).toBeNull();

    result.current.rememberForQuiz();
    expect(rememberQuizReturn).toHaveBeenCalledWith("/categories/local-food-drinks");
  });

  it("puts a picked subcategory next to the category and keeps it in the link", async () => {
    const seen: URLSearchParams[] = [];
    mockApi((p) => seen.push(p));
    goTo("/categories/local-food-drinks?date=2030-06-01");
    const { result } = categoryPage("local-food-drinks", { quiz: "taken" });

    act(() => result.current.toggleSubcategory("bars-nightlife-drinks"));
    expect(result.current.rowChips[1]).toMatchObject({ kind: "subcategory", slug: "bars-nightlife-drinks", selected: true });
    expect(result.current.panel.focus?.subcategories?.find((s) => s.slug === "bars-nightlife-drinks")?.selected).toBe(true);
    expect(nav.replace).toHaveBeenLastCalledWith(
      "/categories/local-food-drinks?date=2030-06-01&subcategory=bars-nightlife-drinks",
      { scroll: false },
    );
    await waitFor(() => expect(seen.at(-1)?.get("interest")).toBe("bars-nightlife-drinks"));

    // Tapping it again takes it off, and out of the link.
    act(() => result.current.toggleSubcategory("bars-nightlife-drinks"));
    expect(result.current.filters.subcategories).toEqual([]);
  });

  it("opens on the subcategories in the link, ignoring any that belong to another category", () => {
    mockApi();
    goTo("/categories/local-food-drinks?subcategory=cafes-coffee-culture&subcategory=hiking-trails");
    const { result } = categoryPage("local-food-drinks", {
      quiz: "taken",
      subcategoryParams: ["cafes-coffee-culture", "hiking-trails"],
    });

    expect(result.current.filters.categories).toEqual(["local-food-drinks"]);
    expect(result.current.filters.subcategories).toEqual(["cafes-coffee-culture"]);
  });

  it("opens a subcategory page on its parent category with that subcategory picked", () => {
    mockApi();
    goTo("/categories/street-food-markets");
    const { result } = categoryPage("street-food-markets", { quiz: "taken" });

    expect(result.current.focus?.slug).toBe("local-food-drinks");
    expect(result.current.filters.subcategories).toEqual(["street-food-markets"]);
    expect(result.current.pageCategory).toBe("local-food-drinks");

    // Taking it off is written down, so a refresh doesn't put it back.
    act(() => result.current.toggleSubcategory("street-food-markets"));
    expect(nav.replace).toHaveBeenLastCalledWith("/categories/street-food-markets?category=local-food-drinks", { scroll: false });
  });

  it("leaves a category page for every result when its category is removed, keeping the dates and guests", () => {
    mockApi();
    goTo("/categories/local-food-drinks?date=2030-06-01&guests=3&subcategory=street-food-markets");
    const { result } = categoryPage("local-food-drinks", { quiz: "taken", subcategoryParams: ["street-food-markets"] });

    act(() => result.current.toggleCategory("local-food-drinks"));
    expect(nav.push).toHaveBeenCalledWith("/search?date=2030-06-01&guests=3");
  });

  it("on the general results, removing the category brings the full row back and takes it out of the link", () => {
    mockApi();
    goTo("/search?category=local-food-drinks");
    audience = "guest";
    const { result } = renderHookWithProviders(() =>
      useSearchResultsViewModel({ subject: { kind: "category", label: "All experiences" }, categoryParams: ["local-food-drinks"] }),
    );
    nav.pathname = "/search";

    expect(result.current.rowChips.filter((c) => c.kind === "category")).toHaveLength(1);
    act(() => result.current.toggleCategory("local-food-drinks"));
    expect(result.current.focus).toBeNull();
    expect(result.current.rowChips.filter((c) => c.kind === "category").length).toBeGreaterThan(10);
    expect(nav.replace).toHaveBeenLastCalledWith("/search", { scroll: false });
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("changing category keeps price and time of day, clears the old subcategories and says so", () => {
    mockApi();
    goTo("/categories/local-food-drinks");
    const { result } = categoryPage("local-food-drinks", { quiz: "taken" });

    act(() => result.current.setPrice({ min: null, max: 10000 }));
    act(() => result.current.toggleOption("timeOfDay", "evening"));
    act(() => result.current.toggleSubcategory("cafes-coffee-culture"));
    act(() => result.current.toggleSubcategory("street-food-markets"));

    act(() => result.current.changeCategory("culture-history"));
    expect(result.current.filters.categories).toEqual(["culture-history"]);
    expect(result.current.filters.subcategories).toEqual([]);
    expect(result.current.filters.price.max).toBe(10000);
    expect(result.current.filters.timeOfDay).toBe("evening");
    expect(result.current.clearedNote).toBe(2);
    expect(result.current.heading).toBe("Culture & history in Lagos");
    expect(nav.replace).toHaveBeenLastCalledWith("/categories/local-food-drinks?category=culture-history", { scroll: false });
  });
});

describe("useSearchResultsViewModel while events are off", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_EVENTS_ENABLED", ""));

  it("picks only the experience categories with Picked for your taste", () => {
    mockApi();
    const { result } = setup("taken");

    act(() => result.current.togglePickedForYou());
    expect(result.current.filters.categories).toEqual(["art-creativity", "culture-history", "local-food-drinks"]);
    expect(result.current.panel.featured[0].selected).toBe(true);
  });
});
