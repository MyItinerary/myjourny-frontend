import { useMemo } from "react";

import { useInterestCategories } from "@/lib/queries/categories";

import {
  EXPERIENCE_CATEGORIES,
  LABEL_OVERRIDES,
  SUBCATEGORIES,
  type CatalogCategory,
  type CatalogSubcategory,
} from "./filter-catalog";

/** The parts of a GET /categories?tree=true row this reads. */
export interface ApiCategoryNode {
  slug: string;
  text: string;
  is_active?: boolean;
  children?: ApiCategoryNode[];
}

/** Every experience category's subcategories, in order, by parent slug. */
export type Taxonomy = Record<string, CatalogSubcategory[]>;

/**
 * The API's subcategories, filled in from the catalogue. The catalogue's order wins and anything it lacks is
 * added from the API after it, so a subcategory the API hasn't got yet still shows, and a new one in the API
 * shows without a release. Labels come from the API (UK spelling over its US one).
 */
export function mergeTaxonomy(api: ApiCategoryNode[] | undefined): Taxonomy {
  const taxonomy: Taxonomy = {};
  for (const category of EXPERIENCE_CATEGORIES) {
    const children = (api?.find((c) => c.slug === category.slug)?.children ?? []).filter((c) => c.is_active !== false);
    const fromApi = new Map(children.map((c) => [c.slug, c]));
    const fallback = SUBCATEGORIES.filter((s) => s.parentSlug === category.slug);
    const label = (slug: string, text: string) => LABEL_OVERRIDES[slug] ?? text;
    taxonomy[category.slug] = [
      ...fallback.map((s) => ({ ...s, label: label(s.slug, fromApi.get(s.slug)?.text ?? s.label) })),
      ...children
        .filter((c) => !fallback.some((s) => s.slug === c.slug))
        .map((c) => ({ slug: c.slug, label: label(c.slug, c.text), parentSlug: category.slug })),
    ];
  }
  return taxonomy;
}

/** The catalogue on its own: what shows until GET /categories answers, or if it fails. */
export const FALLBACK_TAXONOMY: Taxonomy = mergeTaxonomy(undefined);

export function allSubcategories(taxonomy: Taxonomy): CatalogSubcategory[] {
  return Object.values(taxonomy).flat();
}

/**
 * What a category page's slug is. An experience category is the category itself; a subcategory is its parent
 * with that subcategory picked. Anything else (an event category, an unknown slug) isn't one we can focus on.
 */
export function resolveCategorySlug(
  slug: string | undefined,
  taxonomy: Taxonomy,
): { category: CatalogCategory; subcategory: CatalogSubcategory | null } | null {
  if (!slug) return null;
  const category = EXPERIENCE_CATEGORIES.find((c) => c.slug === slug);
  if (category) return { category, subcategory: null };
  const subcategory = allSubcategories(taxonomy).find((s) => s.slug === slug);
  const parent = subcategory && EXPERIENCE_CATEGORIES.find((c) => c.slug === subcategory.parentSlug);
  return subcategory && parent ? { category: parent, subcategory } : null;
}

/**
 * The experience category the results are narrowed to: set when exactly one category is picked and it's an
 * experience one. Several picked (Picked for your taste) or an event category keep the general row.
 */
export function focusCategory(categories: string[]): CatalogCategory | null {
  if (categories.length !== 1) return null;
  return EXPERIENCE_CATEGORIES.find((c) => c.slug === categories[0]) ?? null;
}

/** The taxonomy from GET /categories, with the catalogue filling the gaps (and standing in while it loads). */
export function useCategoryTaxonomy(): Taxonomy {
  const { data } = useInterestCategories({ tree: true });
  return useMemo(() => mergeTaxonomy(data), [data]);
}
