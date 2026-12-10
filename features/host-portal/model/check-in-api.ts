import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { GuideBooking } from "./guide-bookings.types";
import type { TicketLookup } from "./ticket-scan";

// Check-ins and no-shows change what Bookings and the Calendar show.
const refresh = (queryClient: ReturnType<typeof useQueryClient>) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ["guide", "bookings"] }),
    queryClient.invalidateQueries({ queryKey: ["guide", "calendar"] }),
  ]);

/** Checks a guest in from their ticket's QR token or the booking code. */
export function useCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (lookup: TicketLookup) =>
      (await apiClient.post<GuideBooking>("/bookings/guide/check-in", lookup)).data,
    onSuccess: () => refresh(queryClient),
  });
}

/** Marks a booking as a no-show, or (`undo`) clears it. No money moves. */
export function useNoShow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, undo = false }: { id: string; undo?: boolean }) =>
      (await apiClient.request<GuideBooking>({ method: undo ? "DELETE" : "POST", url: `/bookings/guide/${id}/no-show` })).data,
    onSuccess: () => refresh(queryClient),
  });
}
