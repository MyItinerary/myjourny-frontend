import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { useInterestCategories } from "@/lib/queries/categories";

import type {
  CategoryNames,
  GuideBulkResult,
  GuideExperience,
  GuideListingAction,
} from "./guide-listings.types";

const LISTINGS_KEY = ["guide", "experiences"] as const;

/** The guide's own listings, whatever their status. */
export function useGuideExperiences(enabled: boolean) {
  return useQuery({
    queryKey: LISTINGS_KEY,
    queryFn: async () => (await apiClient.get<GuideExperience[]>("/guide/experiences")).data,
    enabled,
  });
}

/** One of the guide's listings; the public page only has live ones. */
export function useGuideExperience(id: string, enabled: boolean) {
  return useQuery({
    queryKey: [...LISTINGS_KEY, id],
    queryFn: async () => (await apiClient.get<GuideExperience>(`/guide/experiences/${id}`)).data,
    enabled,
  });
}

/** A short-lived token that opens one of the guide's listings on the preview page, live or not. */
export async function fetchGuidePreviewToken(id: string): Promise<string> {
  const { data } = await apiClient.post<{ token: string }>(`/guide/experiences/${id}/preview-token`);
  return data.token;
}

export function useDeleteGuideExperience() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/experiences/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LISTINGS_KEY }),
  });
}

/** Hide, show, pause, resume, archive or restore one listing. */
export function useGuideListingAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: GuideListingAction }) =>
      (await apiClient.post<GuideExperience>(`/guide/experiences/${id}/status`, { action })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LISTINGS_KEY }),
  });
}

/** The same action on several listings; ones it doesn't fit come back as skipped. */
export function useGuideBulkListingAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, action }: { ids: string[]; action: GuideListingAction }) =>
      (await apiClient.post<GuideBulkResult>("/guide/experiences/bulk-status", { ids, action })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LISTINGS_KEY }),
  });
}

/** A copy of the listing that isn't live yet, for the host to edit. */
export function useDuplicateGuideExperience() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post<GuideExperience>(`/guide/experiences/${id}/duplicate`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: LISTINGS_KEY }),
  });
}

/** The publish-checklist keys itin sends with a 422 when showing or resuming
 * would put an incomplete listing live; null for any other error. */
export function missingForPublish(error: unknown): string[] | null {
  const response = (error as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
  const detail = response?.data?.detail as { missing?: unknown } | undefined;
  if (response?.status !== 422 || !Array.isArray(detail?.missing)) return null;
  return detail.missing.filter((m): m is string => typeof m === "string");
}

/** Interest category and subcategory names by slug. */
export function useCategoryNames(): CategoryNames {
  const { data } = useInterestCategories({ tree: true });
  const names: CategoryNames = {};
  for (const category of data ?? []) {
    names[category.slug] = category.text;
    for (const child of category.children ?? []) names[child.slug] = child.text;
  }
  return names;
}
