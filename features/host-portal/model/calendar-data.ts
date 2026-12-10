import type { CalendarEvent } from "./calendar.types";
import { type GuideCalendarSession, useGuideCalendar } from "./guide-calendar-api";
import { useHostAccess } from "./host-access";
import { isSample } from "./listings-data";
import { sampleCalendar } from "./sample-calendar";

export type HostCalendarData = {
  events: CalendarEvent[];
  /** Days blocked on every listing, "YYYY-MM-DD". */
  initialBlocked: string[];
  /** True when blocking saves to itin; false for the design's sample dates. */
  live: boolean;
  loading: boolean;
};

/** "Lagos Island Photowalk 16:00", "6 of 8 guests". Sessions nobody booked are left out. */
export function sessionsToEvents(sessions: GuideCalendarSession[]): CalendarEvent[] {
  return sessions
    .filter((s) => s.confirmed + s.held > 0)
    .map((s) => {
      const guests = s.confirmed + s.held;
      const noun = guests === 1 && !s.capacity ? "guest" : "guests";
      return {
        id: `${s.experience_id}@${s.starts_at}`,
        date: s.local_date,
        title: `${s.experience_title} ${s.local_time.slice(0, 5)}`,
        note: [s.capacity ? `${guests} of ${s.capacity} guests` : `${guests} ${noun}`, s.checked_in ? `${s.checked_in} checked in` : ""]
          .filter(Boolean)
          .join(" · "),
        kind: s.seats_left === 0 ? "sold-out" : "booked",
        guests,
      };
    });
}

/** The guide's booked sessions and blocked days between from and to, from
 * itin. While the design is reviewed, `?preview=full` shows the design's
 * sample dates instead; that's off in production builds. */
export function useHostCalendar(
  preview: string | null,
  today: string | null,
  from: string | null,
  to: string | null,
): HostCalendarData {
  const sample = isSample(preview);
  const access = useHostAccess();
  const guide = !sample && (access === "approved" || access === "pending" || access === "rejected");
  const { data, isLoading } = useGuideCalendar(from, to, guide);

  if (sample) {
    if (!today) return { events: [], initialBlocked: [], live: false, loading: false };
    const s = sampleCalendar(today);
    return { events: s.events, initialBlocked: s.blocked, live: false, loading: false };
  }
  return {
    events: sessionsToEvents(data?.sessions ?? []),
    initialBlocked: data?.blocked_dates ?? [],
    live: guide,
    loading: guide && isLoading,
  };
}
