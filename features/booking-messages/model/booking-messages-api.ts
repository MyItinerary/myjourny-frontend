import { type InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { MessageDto, MessageRole, MessagesPageDto, ThreadPageDto } from "./booking-messages.types";

export const MESSAGES_KEY = ["messages"] as const;
export const threadsKey = (role: MessageRole) => [...MESSAGES_KEY, "threads", role] as const;
export const threadKey = (bookingId: string) => [...MESSAGES_KEY, "thread", bookingId] as const;

/** The user's threads on one side: the host inbox, or the traveller's. */
export function useMessageThreads(role: MessageRole, enabled = true, limit = 50) {
  return useQuery({
    queryKey: [...threadsKey(role), limit],
    queryFn: async () =>
      (await apiClient.get<ThreadPageDto>("/messages/threads", { params: { role, limit } })).data,
    enabled,
  });
}

/** One booking's messages, newest page first; older pages load on request. */
export function useBookingMessages(bookingId: string | null, enabled = true) {
  return useInfiniteQuery({
    queryKey: threadKey(bookingId ?? ""),
    queryFn: async ({ pageParam }) =>
      (
        await apiClient.get<MessagesPageDto>(`/bookings/${bookingId}/messages`, {
          params: pageParam ? { before: pageParam } : {},
        })
      ).data,
    initialPageParam: null as number | null,
    getNextPageParam: (page) => (page.has_more && page.items[0] ? page.items[0].id : null),
    enabled: enabled && !!bookingId,
  });
}

/** All loaded messages, oldest first. */
export const allMessages = (data: InfiniteData<MessagesPageDto> | undefined): MessageDto[] =>
  data ? [...data.pages].reverse().flatMap((page) => page.items ?? []) : [];

export function useSendMessage(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) =>
      (await apiClient.post<MessageDto>(`/bookings/${bookingId}/messages`, { text })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MESSAGES_KEY }),
  });
}

export function useMarkThreadRead(bookingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => (await apiClient.post<{ read: number }>(`/bookings/${bookingId}/messages/read`)).data,
    onSuccess: ({ read }) => {
      if (read > 0) void queryClient.invalidateQueries({ queryKey: [...MESSAGES_KEY, "threads"] });
    },
  });
}
