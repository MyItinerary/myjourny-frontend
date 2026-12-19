import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { GuideBooking } from "./guide-bookings.types";

/** itin's answer to a cancel: cancelled now (nothing was paid), or a request
 * sent to MyJourny to refund the guest. */
export type GuideCancellation = { booking_status: string; request?: { id: string } | null };

const refresh = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ["guide", "bookings"] }),
    queryClient.invalidateQueries({ queryKey: ["guide", "calendar"] }),
  ]);

/** Marks a confirmed booking complete once its session has started. */
export function useCompleteBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.patch<GuideBooking>(`/bookings/guide/${id}`, { status: "completed" })).data,
    onSuccess: () => refresh(queryClient),
  });
}

/** Cancels a booking as its guide. A paid one goes to MyJourny to refund in full. */
export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      (await apiClient.post<GuideCancellation>(`/bookings/guide/${id}/cancel`, { reason })).data,
    onSuccess: () => refresh(queryClient),
  });
}
