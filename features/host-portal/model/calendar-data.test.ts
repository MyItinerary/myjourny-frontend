import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { sessionsToEvents, useHostCalendar } from "./calendar-data";
import type { GuideCalendarSession } from "./guide-calendar-api";
import type { HostAccess } from "./host-access";

const access = vi.hoisted(() => ({ current: "approved" as HostAccess }));
vi.mock("./host-access", () => ({ useHostAccess: () => access.current }));

const session = (over: Partial<GuideCalendarSession> = {}): GuideCalendarSession => ({
  experience_id: "photowalk",
  experience_title: "Lagos Island Photowalk",
  starts_at: "2026-09-20T15:00:00Z",
  local_date: "2026-09-20",
  local_time: "16:00:00",
  capacity: 8,
  confirmed: 5,
  held: 1,
  seats_left: 2,
  bookings_count: 3,
  blocked: false,
  ...over,
});

beforeEach(() => {
  access.current = "approved";
});
afterEach(() => vi.unstubAllEnvs());

describe("sessionsToEvents", () => {
  it("names each booked session by listing and start time, with guests out of capacity", () => {
    expect(sessionsToEvents([session()])).toEqual([
      { id: "photowalk@2026-09-20T15:00:00Z", date: "2026-09-20", title: "Lagos Island Photowalk 16:00", note: "6 of 8 guests", kind: "booked", guests: 6 },
    ]);
  });

  it("adds how many guests are checked in once anyone is", () => {
    expect(sessionsToEvents([session({ checked_in: 3 })])[0].note).toBe("6 of 8 guests · 3 checked in");
    expect(sessionsToEvents([session({ checked_in: 0 })])[0].note).toBe("6 of 8 guests");
  });

  it("marks full sessions sold out, counts guests without a capacity, and leaves out empty sessions", () => {
    const events = sessionsToEvents([
      session({ seats_left: 0, confirmed: 8, held: 0 }),
      session({ capacity: null, seats_left: null, confirmed: 1, held: 0, starts_at: "b" }),
      session({ confirmed: 0, held: 0, starts_at: "c" }),
    ]);
    expect(events.map((e) => [e.kind, e.note])).toEqual([
      ["sold-out", "8 of 8 guests"],
      ["booked", "1 guest"],
    ]);
  });
});

describe("useHostCalendar", () => {
  it("loads the guide's sessions and blocked days for the dates shown", async () => {
    let asked = "";
    server.use(
      http.get(apiUrl("/guide/calendar"), ({ request }) => {
        asked = new URL(request.url).search;
        return HttpResponse.json({ sessions: [session()], blocked_dates: ["2026-09-30"] });
      }),
    );
    const { result } = renderHookWithProviders(() => useHostCalendar(null, "2026-09-19", "2026-09-01", "2026-09-30"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(asked).toBe("?from=2026-09-01&to=2026-09-30");
    expect(result.current.events).toHaveLength(1);
    expect(result.current.initialBlocked).toEqual(["2026-09-30"]);
    expect(result.current.live).toBe(true);
  });

  it("doesn't ask itin for a traveller's calendar", () => {
    access.current = "traveller";
    const { result } = renderHookWithProviders(() => useHostCalendar(null, "2026-09-19", "2026-09-01", "2026-09-30"));
    expect(result.current).toEqual({ events: [], initialBlocked: [], live: false, loading: false });
  });

  it("fills in the design's sample dates for ?preview=full, but not in production", () => {
    const { result } = renderHookWithProviders(() => useHostCalendar("full", "2026-09-19", null, null));
    expect(result.current.events).toHaveLength(4);
    expect(result.current.initialBlocked).toHaveLength(2);
    expect(result.current.live).toBe(false);
    vi.stubEnv("NODE_ENV", "production");
    access.current = "traveller";
    expect(renderHookWithProviders(() => useHostCalendar("full", "2026-09-19", null, null)).result.current.events).toEqual([]);
  });
});
