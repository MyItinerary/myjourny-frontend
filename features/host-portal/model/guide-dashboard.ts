import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { GuideDashboard } from "./guide-dashboard.types";

export const GUIDE_DASHBOARD_KEY = ["guide", "dashboard"] as const;

export function useGuideDashboard(enabled = true) {
  return useQuery({
    queryKey: GUIDE_DASHBOARD_KEY,
    queryFn: async () => (await apiClient.get<GuideDashboard>("/guide/dashboard")).data,
    enabled,
  });
}

/** One booking's share for the guide (itin GET /guide/earnings). */
export type GuideEarningLine = {
  booking_id: string;
  experience_title: string | null;
  /** Naive UTC, or null when the booking has no session time. */
  session_at: string | null;
  currency: string;
  earned: string;
};

/** Per-booking earnings, for the home chart and the next session's payout. */
export function useGuideEarningLines(enabled = true) {
  return useQuery({
    queryKey: ["guide", "earnings"] as const,
    // Same cache entry as the Earnings page, which reads the whole response.
    queryFn: async () => (await apiClient.get<{ bookings: GuideEarningLine[] }>("/guide/earnings")).data,
    select: (data) => data.bookings,
    enabled,
  });
}
