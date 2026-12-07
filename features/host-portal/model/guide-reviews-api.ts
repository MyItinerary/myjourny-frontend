import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { GuideReview, GuideReviewsPage, GuideReviewsQuery } from "./guide-reviews.types";

const REVIEWS_KEY = ["guide", "reviews"] as const;
export const REVIEWS_PER_PAGE = 10;

/** itin's query for a page of the host's reviews. */
export function reviewParams({ page, filter, experienceId }: GuideReviewsQuery) {
  return {
    page,
    limit: REVIEWS_PER_PAGE,
    ...(typeof filter === "number" ? { rating: filter } : {}),
    ...(filter === "unanswered" ? { unanswered: true } : {}),
    ...(experienceId ? { experience_id: experienceId } : {}),
  };
}

/** A page of reviews of the host's listings, or of one of them. */
export function useGuideReviews(query: GuideReviewsQuery, enabled = true) {
  const params = reviewParams(query);
  return useQuery({
    queryKey: [...REVIEWS_KEY, params],
    queryFn: async () => (await apiClient.get<GuideReviewsPage>("/guide/reviews", { params })).data,
    enabled,
    // Keep the last page on screen while the next filter or page loads.
    placeholderData: keepPreviousData,
  });
}

/** The host's reply: the first one, or a change to it (`edit`). */
export function useReplyToReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, text, edit = false }: { id: string; text: string; edit?: boolean }) => {
      const url = `/reviews/${id}/reply`;
      const body = { text };
      return (await (edit ? apiClient.put<GuideReview>(url, body) : apiClient.post<GuideReview>(url, body))).data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REVIEWS_KEY }),
  });
}
