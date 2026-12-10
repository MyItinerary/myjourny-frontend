import { http, HttpResponse } from "msw";
import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import {
  allSubcategories,
  FALLBACK_TAXONOMY,
  focusCategory,
  mergeTaxonomy,
  resolveCategorySlug,
  useCategoryTaxonomy,
} from "./category-taxonomy";
import { EXPERIENCE_CATEGORIES, SUBCATEGORIES } from "./filter-catalog";

const API = [
  {
    slug: "culture-history",
    text: "Culture & history",
    children: [
      { slug: "historic-neighborhoods-landmarks", text: "Historic neighborhoods & landmarks" },
      { slug: "museums-heritage-sites", text: "Museums & heritage" },
      { slug: "old-stuff", text: "Old stuff", is_active: false },
      { slug: "food-tours-history", text: "Food tours with a history" },
    ],
  },
];

describe("mergeTaxonomy", () => {
  it("gives every experience category its subcategories from the catalogue when the API has none", () => {
    expect(Object.keys(FALLBACK_TAXONOMY)).toEqual(EXPERIENCE_CATEGORIES.map((c) => c.slug));
    expect(allSubcategories(FALLBACK_TAXONOMY)).toEqual(SUBCATEGORIES);
  });

  it("takes the API's labels in the catalogue's order, adds the API's new ones after and skips inactive ones", () => {
    const culture = mergeTaxonomy(API)["culture-history"];
    expect(culture.map((s) => s.label)).toEqual([
      "Museums & heritage",
      "Local traditions & festivals",
      // UK spelling over the API's US one.
      "Historic neighbourhoods & landmarks",
      "Food tours with a history",
    ]);
    expect(culture.every((s) => s.parentSlug === "culture-history")).toBe(true);
  });
});

describe("resolveCategorySlug", () => {
  it("knows an experience category, and a subcategory as its parent with it picked", () => {
    expect(resolveCategorySlug("local-food-drinks", FALLBACK_TAXONOMY)).toMatchObject({
      category: { slug: "local-food-drinks" },
      subcategory: null,
    });
    expect(resolveCategorySlug("hiking-trails", FALLBACK_TAXONOMY)).toMatchObject({
      category: { slug: "nature-outdoors" },
      subcategory: { slug: "hiking-trails" },
    });
  });

  it("doesn't focus on an event category or an unknown slug", () => {
    expect(resolveCategorySlug("music-live-shows", FALLBACK_TAXONOMY)).toBeNull();
    expect(resolveCategorySlug("boat-cruises", FALLBACK_TAXONOMY)).toBeNull();
    expect(resolveCategorySlug(undefined, FALLBACK_TAXONOMY)).toBeNull();
  });
});

describe("focusCategory", () => {
  it("is the one experience category picked, and nothing for several or an event category", () => {
    expect(focusCategory(["art-creativity"])?.label).toBe("Art & creativity");
    expect(focusCategory(["art-creativity", "local-food-drinks"])).toBeNull();
    expect(focusCategory(["music-live-shows"])).toBeNull();
    expect(focusCategory([])).toBeNull();
  });
});

describe("useCategoryTaxonomy", () => {
  it("starts from the catalogue and takes in GET /categories once it answers", async () => {
    server.use(http.get(apiUrl("/categories"), () => HttpResponse.json(API)));
    const { result } = renderHookWithProviders(() => useCategoryTaxonomy());

    expect(result.current["culture-history"].map((s) => s.slug)).not.toContain("food-tours-history");
    await waitFor(() => expect(result.current["culture-history"].map((s) => s.slug)).toContain("food-tours-history"));
  });
});
