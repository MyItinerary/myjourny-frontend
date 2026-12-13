import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

/** One session of one of the guide's listings (itin GET /guide/calendar). */
export type GuideCalendarSession = {
  experience_id: string;
  experience_title: string;
  starts_at: string;
  local_date: string;
  /** "16:00:00" */
  local_time: string;
  capacity: number | null;
  /** Seats in paid bookings. */
  confirmed: number;
  /** Seats held by bookings waiting for payment. */
  held: number;
  seats_left: number | null;
  bookings_count: number;
  blocked: boolean;
  /** Guests the guide has checked in (older itin leaves it out). */
  checked_in?: number;
};

export type GuideCalendar = { sessions: GuideCalendarSession[]; blocked_dates: string[] };

export type GuideBlockResult = { blocked_dates: string[]; cancelled: number; refund_requests: number };

const CALENDAR_KEY = ["guide", "calendar"] as const;

/** The guide's sessions and blocked days for local dates from..to ("YYYY-MM-DD"). */
export function useGuideCalendar(from: string | null, to: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [...CALENDAR_KEY, from, to],
    queryFn: async () => (await apiClient.get<GuideCalendar>("/guide/calendar", { params: { from, to } })).data,
    enabled: enabled && !!from && !!to,
  });
}

/** Blocks whole days on every listing. Without cancelBookings, itin refuses
 * when bookings are on those days; see bookingsInTheWay. */
export function useBlockGuideDates() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ dates, cancelBookings = false }: { dates: string[]; cancelBookings?: boolean }) =>
      (await apiClient.post<GuideBlockResult>("/guide/calendar/blocks", { dates, cancel_bookings: cancelBookings })).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CALENDAR_KEY }),
  });
}

export function useUnblockGuideDate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (date: string) => {
      await apiClient.delete(`/guide/calendar/blocks/${date}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CALENDAR_KEY }),
  });
}

/** How many bookings stopped a block (itin's 409), or null for any other error. */
export function bookingsInTheWay(error: unknown): number | null {
  const response = (error as { response?: { status?: number; data?: { detail?: { affected_bookings?: unknown } } } })
    ?.response;
  if (response?.status !== 409) return null;
  const detail = response.data?.detail;
  return typeof detail?.affected_bookings === "number" ? detail.affected_bookings : null;
}
