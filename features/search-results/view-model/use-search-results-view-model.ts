import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { rememberQuizReturn, useTasteQuizAudience, useTasteQuizCtaViewModel } from "@/features/taste-quiz-cta";
import { apiErrorMessage } from "@/lib/api-error";
import { experienceListItemToCardProps } from "@/lib/queries/experiences";

import { allSubcategories, focusCategory, useCategoryTaxonomy } from "../model/category-taxonomy";
import { ALL_CATEGORIES, FOR_YOU_CATEGORY_SLUGS, isTypeShown, PRICE_QUICK_RANGES } from "../model/filter-catalog";
import { buildDropdownGroups, buildPanel, isTonight, isWeekend } from "../model/search-panel";
import {
  activeType,
  buildResultsHeading,
  buildFocusHeading,
  buildRowChips,
  changeCategory as changeCategoryIn,
  countActiveFilters,
  dateRangeFromLink,
  EMPTY_FILTERS,
  formatResultsCount,
  normalizeFilters,
  PRICE_CEILING,
  resultsNoun,
  toggleType as toggleTypeIn,
  UNDER_15K,
  useResultsListing,
} from "../model/search-results";
import { linkParamsFor, sameSelection, selectionFromLink } from "../model/results-link";
import type {
  ActiveChipId,
  DateRange,
  DropdownFilterId,
  DurationBand,
  ListingType,
  PriceRange,
  ResultsFilters,
  TimeOfDay,
} from "../model/search-results.types";

const PAGE_SIZE = 16;
const MAX_GROUP_SIZE = 50;
const DAY = 24 * 60 * 60 * 1000;

export interface UseSearchResultsViewModelOptions {
  /** What was searched for, as the page heading is worded from it. */
  subject: { kind: "city" | "category" | "query"; label: string };
  city?: string;
  /** The category slug a category page lists; chips picked in the row replace it. */
  interest?: string;
  search?: string;
  /** The first day from the results link (YYYY-MM-DD). */
  date?: string;
  /** The last day of a range from the results link. */
  until?: string;
  /** The party size from the results link. */
  guests?: string;
  /** Whether children are coming, from the results link. */
  children?: boolean;
  /** The categories in the results link (`category`), which take over from the page's own. */
  categoryParams?: string[];
  /** The subcategories in the results link (`subcategory`). */
  subcategoryParams?: string[];
}

/** The group size a results link asks for: 1 (no filter) unless it names more. */
function groupSizeFromLink(guests?: string): number {
  const size = Number.parseInt(guests ?? "", 10);
  return Number.isFinite(size) && size > 1 ? Math.min(size, MAX_GROUP_SIZE) : 1;
}

function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function comingWeekend(): DateRange {
  const t = today();
  const saturday = new Date(t.getFullYear(), t.getMonth(), t.getDate() + ((6 - t.getDay() + 7) % 7));
  return { start: saturday, end: new Date(saturday.getTime() + DAY) };
}

export function useSearchResultsViewModel({
  subject,
  city,
  interest,
  search,
  date,
  until,
  guests,
  children,
  categoryParams,
  subcategoryParams,
}: UseSearchResultsViewModelOptions) {
  const router = useRouter();
  const pathname = usePathname();
  const taxonomy = useCategoryTaxonomy();
  const known = useMemo(() => new Set(allSubcategories(taxonomy).map((s) => s.slug)), [taxonomy]);
  // A category page opens on its category (or a subcategory page on its parent, with it picked) unless the
  // link names others.
  const link = selectionFromLink({ pageSlug: interest, categoryParams, subcategoryParams, taxonomy });

  const [filters, setFilters] = useState<ResultsFilters>(() =>
    normalizeFilters(
      {
        ...EMPTY_FILTERS,
        categories: link.categories,
        subcategories: link.subcategories,
        dateRange: dateRangeFromLink(date, until),
        groupSize: groupSizeFromLink(guests),
      },
      known,
    ),
  );
  // Set when choosing or clearing a type removed filters that no longer apply.
  const [clearedNote, setClearedNote] = useState<number | null>(null);
  const [openDropdown, setOpenDropdown] = useState<DropdownFilterId | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  // The date picker applies on "Apply", everything else is live.
  const [draftRange, setDraftRange] = useState<DateRange>(EMPTY_FILTERS.dateRange);

  // A new search from the nav can land on the same page with other dates or guests.
  const linkSearch = `${date ?? ""}|${until ?? ""}|${guests ?? ""}`;
  const [seenLinkSearch, setSeenLinkSearch] = useState(linkSearch);
  if (linkSearch !== seenLinkSearch) {
    setSeenLinkSearch(linkSearch);
    setFilters((f) => ({ ...f, dateRange: dateRangeFromLink(date, until), groupSize: groupSizeFromLink(guests) }));
  }

  const tookQuiz = useTasteQuizAudience() === "taken";
  const quizHref = useTasteQuizCtaViewModel().href;
  const listing = useResultsListing({ city, interest, search, children, filters, pageSize: PAGE_SIZE });

  const items = useMemo(
    () => (listing.data?.pages ?? []).flatMap((p) => p.items).map(experienceListItemToCardProps),
    [listing.data],
  );
  const total = listing.data?.pages[0]?.total;

  const update = useCallback(
    (change: (f: ResultsFilters) => ResultsFilters) => {
      setFilters((prev) => normalizeFilters(change(prev), known));
      setClearedNote(null);
    },
    [known],
  );

  const focus = focusCategory(filters.categories);
  const pageCategory = link.pageCategory;

  // The picked category and subcategories live in the link, so a refresh, Back or a shared link shows the same.
  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    const inLink = selectionFromLink({
      pageSlug: interest,
      categoryParams: current.getAll("category"),
      subcategoryParams: current.getAll("subcategory"),
      taxonomy,
    });
    const selection = { categories: filters.categories, subcategories: filters.subcategories };
    if (sameSelection(selection, inLink)) return;
    const query = linkParamsFor(selection, current, inLink.pageDefault).toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [filters.categories, filters.subcategories, interest, pathname, router, taxonomy]);

  /** Back to every result: on a category page that means leaving it for the general results. */
  const leaveCategoryPage = useCallback(() => {
    const kept = new URLSearchParams();
    const current = new URLSearchParams(window.location.search);
    for (const key of ["date", "until", "guests", "children"]) {
      const value = current.get(key);
      if (value) kept.set(key, value);
    }
    const query = kept.toString();
    router.push(query ? `/search?${query}` : "/search");
  }, [router]);

  const toggleCategory = useCallback(
    (slug: string) => {
      if (slug === pageCategory && filters.categories[0] === slug) {
        leaveCategoryPage();
        return;
      }
      update((f) => ({
        ...f,
        categories: f.categories.includes(slug) ? f.categories.filter((s) => s !== slug) : [slug, ...f.categories],
      }));
    },
    [filters.categories, leaveCategoryPage, pageCategory, update],
  );

  const changeCategory = useCallback(
    (slug: string) => {
      const result = changeCategoryIn(filters, slug, known);
      setFilters(result.filters);
      setClearedNote(result.cleared > 0 ? result.cleared : null);
    },
    [filters, known],
  );

  const toggleSubcategory = useCallback(
    (slug: string) =>
      update((f) => ({
        ...f,
        subcategories: f.subcategories.includes(slug) ? f.subcategories.filter((s) => s !== slug) : [slug, ...f.subcategories],
      })),
    [update],
  );

  const toggleType = useCallback(
    (type: ListingType) => {
      const result = toggleTypeIn(filters, type, known);
      setFilters(result.filters);
      setClearedNote(result.cleared > 0 ? result.cleared : null);
    },
    [filters, known],
  );

  const toggleDropdown = useCallback(
    (id: DropdownFilterId) => {
      setOpenDropdown((current) => (current === id ? null : id));
      if (id === "dates") setDraftRange(filters.dateRange);
    },
    [filters.dateRange],
  );
  const closeDropdown = useCallback(() => setOpenDropdown(null), []);

  const pickDate = useCallback((date: Date) => {
    setDraftRange((range) => {
      // First tap sets the start, the second the end; the same day twice is one day.
      if (!range.start || range.end) return { start: date, end: null };
      return date < range.start ? { start: date, end: null } : { start: range.start, end: date };
    });
  }, []);
  const pickDatePreset = useCallback((start: Date, end: Date) => setDraftRange({ start, end }), []);

  const applyDates = useCallback(() => {
    const { start, end } = draftRange;
    update((f) => ({ ...f, dateRange: { start, end: end ?? start } }));
    setOpenDropdown(null);
  }, [draftRange, update]);

  const clearDates = useCallback(() => {
    setDraftRange(EMPTY_FILTERS.dateRange);
    update((f) => ({ ...f, dateRange: EMPTY_FILTERS.dateRange }));
  }, [update]);

  const setPrice = useCallback((price: PriceRange) => update((f) => ({ ...f, price, free: false })), [update]);
  const toggleFree = useCallback(
    () => update((f) => ({ ...f, free: !f.free, price: EMPTY_FILTERS.price })),
    [update],
  );

  const toggleOption = useCallback(
    (groupId: string, value: string) =>
      update((f) => {
        if (groupId === "timeOfDay") return { ...f, timeOfDay: f.timeOfDay === value ? null : (value as TimeOfDay) };
        if (groupId === "duration") return { ...f, duration: f.duration === value ? null : (value as DurationBand) };
        const list = groupId === "languages" ? f.languages : (f.groups[groupId] ?? []);
        const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
        return groupId === "languages" ? { ...f, languages: next } : { ...f, groups: { ...f.groups, [groupId]: next } };
      }),
    [update],
  );

  const setFlag = useCallback((id: string, on: boolean) => update((f) => ({ ...f, flags: { ...f.flags, [id]: on } })), [update]);
  const setGroupSize = useCallback(
    (size: number) => update((f) => ({ ...f, groupSize: Math.min(MAX_GROUP_SIZE, Math.max(1, size)) })),
    [update],
  );

  const clearChip = useCallback(
    (id: ActiveChipId | DropdownFilterId) => {
      if (id === "type") {
        const type = activeType(filters);
        if (type) toggleType(type);
        return;
      }
      if (id === "dates") setDraftRange(EMPTY_FILTERS.dateRange);
      update((f) => ({
        ...f,
        ...(id === "dates" && { dateRange: EMPTY_FILTERS.dateRange }),
        ...(id === "price" && { price: EMPTY_FILTERS.price, free: false }),
        ...(id === "timeOfDay" && { timeOfDay: null }),
        ...(id === "duration" && { duration: null }),
        ...(id === "languages" && { languages: [] }),
        ...(id === "age" && { groups: { ...f.groups, age: [] } }),
      }));
    },
    [filters, toggleType, update],
  );

  // A picked category is what the page is about, not a filter: Clear all keeps it (its X removes it).
  const clearAll = useCallback(() => {
    setDraftRange(EMPTY_FILTERS.dateRange);
    setFilters(focus ? { ...EMPTY_FILTERS, categories: [focus.slug] } : EMPTY_FILTERS);
    setClearedNote(null);
  }, [focus]);

  const panel = useMemo(() => buildPanel(filters, { tookQuiz, taxonomy }), [filters, tookQuiz, taxonomy]);

  const pickTonight = useCallback(() => {
    const t = today();
    update((f) => ({ ...f, dateRange: isTonight(f) ? EMPTY_FILTERS.dateRange : { start: t, end: t } }));
  }, [update]);
  const pickThisWeekend = useCallback(() => {
    update((f) => ({ ...f, dateRange: isWeekend(f) ? EMPTY_FILTERS.dateRange : comingWeekend() }));
  }, [update]);
  const toggleUnder15k = useCallback(
    () =>
      update((f) => ({
        ...f,
        free: false,
        price: !f.free && f.price.min === null && f.price.max === UNDER_15K.max ? EMPTY_FILTERS.price : UNDER_15K,
      })),
    [update],
  );
  const togglePickedForYou = useCallback(() => {
    update((f) => {
      const type = activeType(f);
      const own = FOR_YOU_CATEGORY_SLUGS.filter((s) => {
        const kind = ALL_CATEGORIES.find((c) => c.slug === s)?.kind;
        return !!kind && isTypeShown(kind) && (type === null || kind === type);
      });
      const allOn = own.every((s) => f.categories.includes(s));
      return {
        ...f,
        categories: allOn
          ? f.categories.filter((s) => !own.includes(s))
          : [...own.filter((s) => !f.categories.includes(s)).reverse(), ...f.categories],
      };
    });
  }, [update]);

  // The picked category is what the page is about, so it doesn't count as a filter on the badge.
  const filterCount = countActiveFilters(filters) - (focus ? 1 : 0);
  const noun = total === undefined ? "results" : resultsNoun(filters, total);
  const focusHeading = focus && subject.kind !== "query";

  return {
    heading: focusHeading ? buildFocusHeading(focus.label, city) : buildResultsHeading(subject),
    // With a category picked, the count only shows once it's the real number.
    countLabel: focusHeading
      ? total === undefined || listing.isError
        ? ""
        : formatResultsCount(total)
      : formatResultsCount(total, listing.isError && items.length === 0),
    /** The experience category the results are narrowed to, if any. */
    focus: focus ? { slug: focus.slug, label: focus.label } : null,
    /** The category the page's own link is about (a subcategory page's is its parent). */
    pageCategory,
    total,
    footerLabel: total === undefined ? "Show results" : `Show ${total} ${noun}`,
    items,
    isLoading: listing.isPending,
    isEmpty: !listing.isPending && !listing.isError && items.length === 0,
    isError: listing.isError,
    errorMessage: listing.isError ? apiErrorMessage(listing.error, "Couldn't load experiences.") : undefined,
    onRetry: () => listing.refetch(),
    isLoadMoreError: listing.isFetchNextPageError,
    hasMore: listing.hasNextPage ?? false,
    isLoadingMore: listing.isFetchingNextPage,
    onLoadMore: () => listing.fetchNextPage(),
    filters,
    filterCount,
    hasActiveFilters: filterCount > 0,
    tookQuiz,
    quizHref,
    rowChips: buildRowChips(filters, { tookQuiz, taxonomy }),
    dropdownGroups: buildDropdownGroups(filters),
    panel,
    clearedNote,
    openDropdown,
    draftRange,
    panelOpen,
    priceQuickRanges: PRICE_QUICK_RANGES,
    priceCeiling: PRICE_CEILING,
    toggleCategory,
    changeCategory,
    /** Saves this page so the taste quiz comes back to it, filters and all. */
    rememberForQuiz: () => rememberQuizReturn(`${window.location.pathname}${window.location.search}`),
    toggleSubcategory,
    toggleType,
    toggleDropdown,
    closeDropdown,
    pickDate,
    pickDatePreset,
    applyDates,
    clearDates,
    setPrice,
    toggleFree,
    toggleOption,
    setFlag,
    setGroupSize,
    clearChip,
    clearAll,
    pickTonight,
    pickThisWeekend,
    toggleUnder15k,
    togglePickedForYou,
    openPanel: () => {
      setOpenDropdown(null);
      setClearedNote(null);
      setPanelOpen(true);
    },
    closePanel: () => setPanelOpen(false),
  };
}

export type SearchResultsViewModel = ReturnType<typeof useSearchResultsViewModel>;
