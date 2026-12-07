import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { bookingsInTheWay, useBlockGuideDates, useGuideCalendar, useUnblockGuideDate } from "./guide-calendar-api";

describe("useGuideCalendar", () => {
  it("asks nothing until it is enabled and has dates", () => {
    expect(renderHookWithProviders(() => useGuideCalendar("2026-09-01", "2026-09-30", false)).result.current.fetchStatus).toBe("idle");
    expect(renderHookWithProviders(() => useGuideCalendar(null, null, true)).result.current.fetchStatus).toBe("idle");
  });
});

describe("blocking days", () => {
  it("sends the dates, and cancel_bookings only when asked", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post(apiUrl("/guide/calendar/blocks"), async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ blocked_dates: ["2026-09-30"], cancelled: 0, refund_requests: 1 }, { status: 201 });
      }),
    );
    const { result } = renderHookWithProviders(() => useBlockGuideDates());

    await act(() => result.current.mutateAsync({ dates: ["2026-09-30"] }));
    await act(() => result.current.mutateAsync({ dates: ["2026-09-30"], cancelBookings: true }));

    expect(bodies).toEqual([
      { dates: ["2026-09-30"], cancel_bookings: false },
      { dates: ["2026-09-30"], cancel_bookings: true },
    ]);
  });

  it("unblocks one day", async () => {
    let deleted = "";
    server.use(
      http.delete(apiUrl("/guide/calendar/blocks/:day"), ({ params }) => {
        deleted = String(params.day);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { result } = renderHookWithProviders(() => useUnblockGuideDate());
    await act(() => result.current.mutateAsync("2026-09-30"));
    await waitFor(() => expect(deleted).toBe("2026-09-30"));
  });
});

describe("bookingsInTheWay", () => {
  it("reads how many bookings stopped a block, and nothing from other errors", () => {
    expect(bookingsInTheWay({ response: { status: 409, data: { detail: { affected_bookings: 2 } } } })).toBe(2);
    expect(bookingsInTheWay({ response: { status: 500 } })).toBeNull();
    expect(bookingsInTheWay(new Error("offline"))).toBeNull();
  });
});
