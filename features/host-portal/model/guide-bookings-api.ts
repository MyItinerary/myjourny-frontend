import { useInfiniteQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { GuideBookingsPage } from "./guide-bookings.types";

/** The guide's paid bookings, newest session first. `paid_only` keeps abandoned
 * checkouts off the pages, so a page of 20 holds real bookings (older itin
 * ignores it, and `isPaid` still filters in the browser). */
export function useGuideBookings(enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["guide", "bookings"],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) =>
      (await apiClient.get<GuideBookingsPage>("/bookings/guide", { params: { page: pageParam, paid_only: true } })).data,
    getNextPageParam: (lastPage) => (lastPage.has_more ? lastPage.page + 1 : undefined),
    enabled,
  });
}
