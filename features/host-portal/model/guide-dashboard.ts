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
