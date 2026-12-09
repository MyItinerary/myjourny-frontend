import { focusCategory, resolveCategorySlug, type Taxonomy } from "./category-taxonomy";

/** The categories and subcategories picked, newest first. */
export interface Selection {
  categories: string[];
  subcategories: string[];
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function sameSelection(a: Selection, b: Selection): boolean {
  return same(a.categories, b.categories) && same(a.subcategories, b.subcategories);
}

/**
 * What a results link picks. `category` and `subcategory` in the query win; without them a category page
 * (`/categories/<slug>`) picks its own category, or a subcategory page its parent with that subcategory.
 * Subcategories that aren't the picked category's own are dropped.
 */
export function selectionFromLink({
  pageSlug,
  categoryParams = [],
  subcategoryParams = [],
  taxonomy,
}: {
  pageSlug?: string;
  categoryParams?: string[];
  subcategoryParams?: string[];
  taxonomy: Taxonomy;
}): Selection & { pageCategory: string | null; pageDefault: Selection | null } {
  const page = resolveCategorySlug(pageSlug, taxonomy);
  const pageDefault: Selection | null = page
    ? { categories: [page.category.slug], subcategories: page.subcategory ? [page.subcategory.slug] : [] }
    : null;

  let selection: Selection;
  if (categoryParams.length > 0) selection = { categories: categoryParams, subcategories: subcategoryParams };
  // Subcategories on their own belong to the page's category.
  else if (subcategoryParams.length > 0) selection = { categories: pageDefault?.categories ?? [], subcategories: subcategoryParams };
  else selection = pageDefault ?? { categories: [], subcategories: [] };

  const focus = focusCategory(selection.categories);
  if (focus) {
    const own = new Set((taxonomy[focus.slug] ?? []).map((s) => s.slug));
    selection = { ...selection, subcategories: selection.subcategories.filter((s) => own.has(s)) };
  }
  return { ...selection, pageCategory: page?.category.slug ?? null, pageDefault };
}

/**
 * The query for a selection: `current` with its `category` and `subcategory` replaced, everything else
 * (dates, guests, a search) kept. On a category page, its own category is left out of the query unless it's
 * needed to tell "no subcategory" apart from the subcategory a subcategory page opens on.
 */
export function linkParamsFor(selection: Selection, current: URLSearchParams, pageDefault: Selection | null): URLSearchParams {
  const params = new URLSearchParams(current);
  params.delete("category");
  params.delete("subcategory");
  if (pageDefault && sameSelection(selection, pageDefault)) return params;

  const needCategory =
    !pageDefault ||
    !same(selection.categories, pageDefault.categories) ||
    (selection.subcategories.length === 0 && pageDefault.subcategories.length > 0);
  if (needCategory) selection.categories.forEach((c) => params.append("category", c));
  selection.subcategories.forEach((s) => params.append("subcategory", s));
  return params;
}
