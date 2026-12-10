import { describe, expect, it } from "vitest";

import { FALLBACK_TAXONOMY } from "./category-taxonomy";
import { linkParamsFor, sameSelection, selectionFromLink } from "./results-link";

const taxonomy = FALLBACK_TAXONOMY;

describe("selectionFromLink", () => {
  it("opens a category page on its own category", () => {
    expect(selectionFromLink({ pageSlug: "local-food-drinks", taxonomy })).toMatchObject({
      categories: ["local-food-drinks"],
      subcategories: [],
      pageCategory: "local-food-drinks",
    });
  });

  it("opens a subcategory page on its parent with it picked", () => {
    expect(selectionFromLink({ pageSlug: "street-food-markets", taxonomy })).toMatchObject({
      categories: ["local-food-drinks"],
      subcategories: ["street-food-markets"],
      pageCategory: "local-food-drinks",
    });
  });

  it("lets the link's category and subcategories win, dropping subcategories of other categories", () => {
    expect(
      selectionFromLink({
        pageSlug: "local-food-drinks",
        categoryParams: ["nature-outdoors"],
        subcategoryParams: ["hiking-trails", "cafes-coffee-culture"],
        taxonomy,
      }),
    ).toMatchObject({ categories: ["nature-outdoors"], subcategories: ["hiking-trails"] });
  });

  it("puts subcategories on their own under the page's category", () => {
    expect(selectionFromLink({ pageSlug: "local-food-drinks", subcategoryParams: ["cafes-coffee-culture"], taxonomy })).toMatchObject({
      categories: ["local-food-drinks"],
      subcategories: ["cafes-coffee-culture"],
    });
  });

  it("picks nothing on the general results without a category in the link", () => {
    expect(selectionFromLink({ taxonomy })).toMatchObject({ categories: [], subcategories: [], pageCategory: null, pageDefault: null });
    expect(selectionFromLink({ categoryParams: ["art-creativity"], taxonomy }).categories).toEqual(["art-creativity"]);
  });
});

describe("linkParamsFor", () => {
  const params = (q: string) => new URLSearchParams(q);
  const food = { categories: ["local-food-drinks"], subcategories: [] };

  it("leaves a category page's own category out of the link and keeps the rest of the query", () => {
    expect(linkParamsFor(food, params("date=2030-06-01&subcategory=old"), food).toString()).toBe("date=2030-06-01");
    expect(
      linkParamsFor({ categories: ["local-food-drinks"], subcategories: ["cafes-coffee-culture"] }, params(""), food).toString(),
    ).toBe("subcategory=cafes-coffee-culture");
  });

  it("names the category when it's another than the page's, or to say a subcategory page has none picked", () => {
    expect(linkParamsFor({ categories: ["culture-history"], subcategories: [] }, params(""), food).toString()).toBe(
      "category=culture-history",
    );
    const subPage = { categories: ["local-food-drinks"], subcategories: ["street-food-markets"] };
    expect(linkParamsFor(food, params(""), subPage).toString()).toBe("category=local-food-drinks");
  });

  it("writes every picked category and subcategory on the general results", () => {
    expect(linkParamsFor({ categories: ["art-creativity"], subcategories: ["street-art-murals"] }, params("q=lagos"), null).toString()).toBe(
      "q=lagos&category=art-creativity&subcategory=street-art-murals",
    );
  });

  it("round-trips: what it writes reads back as the same selection", () => {
    const page = selectionFromLink({ pageSlug: "street-food-markets", taxonomy });
    for (const selection of [
      food,
      { categories: ["local-food-drinks"], subcategories: ["cafes-coffee-culture", "street-food-markets"] },
      { categories: ["nature-outdoors"], subcategories: ["hiking-trails"] },
    ]) {
      const written = linkParamsFor(selection, params(""), page.pageDefault);
      const read = selectionFromLink({
        pageSlug: "street-food-markets",
        categoryParams: written.getAll("category"),
        subcategoryParams: written.getAll("subcategory"),
        taxonomy,
      });
      expect(sameSelection(read, selection)).toBe(true);
    }
  });
});
