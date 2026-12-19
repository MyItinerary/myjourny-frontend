import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { HostNotificationDto } from "./host-notifications.types";

const NOTIFICATIONS_KEY = ["guide", "notifications"] as const;
/** Only the host's own in-app notices, not their traveller ones. */
export const HOST_FILTER = { channel: "in_app", audience: "host" } as const;
export const NOTIFICATIONS_SHOWN = 20;
const POLL_MS = 60_000;

/** The host's latest notices, newest first. */
export function useHostNotifications(enabled: boolean) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, "list"],
    queryFn: async () =>
      (
        await apiClient.get<HostNotificationDto[]>("/notifications/", {
          params: { ...HOST_FILTER, limit: NOTIFICATIONS_SHOWN },
        })
      ).data,
    enabled,
  });
}

/** How many are unread. Checked every minute so the badge keeps up. */
export function useHostUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, "unread"],
    queryFn: async () =>
      (await apiClient.get<{ unread?: number }>("/notifications/unread-count", { params: HOST_FILTER })).data?.unread ?? 0,
    enabled,
    refetchInterval: POLL_MS,
  });
}

export function useMarkHostNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await apiClient.patch<HostNotificationDto>(`/notifications/${id}/read`)).data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
}

export function useMarkAllHostNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await apiClient.patch("/notifications/read-all", null, { params: HOST_FILTER });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
}
