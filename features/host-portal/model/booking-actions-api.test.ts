import { act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useCancelBooking, useCompleteBooking } from "./booking-actions-api";

const BOOKING = { id: "b1", status: "completed", payment_status: "paid", created_at: "2026-12-01T10:00:00" };

describe("booking actions api", () => {
  it("completes a booking and refreshes bookings and the calendar", async () => {
    let sent: unknown = null;
    server.use(http.patch(apiUrl("/bookings/guide/b1"), async ({ request }) => ((sent = await request.json()), HttpResponse.json(BOOKING))));
    const { result, queryClient } = renderHookWithProviders(() => useCompleteBooking());
    queryClient.setQueryData(["guide", "bookings"], { pages: [] });
    queryClient.setQueryData(["guide", "calendar", "a", "b"], { sessions: [] });

    const out = await act(() => result.current.mutateAsync("b1"));

    expect(out.status).toBe("completed");
    expect(sent).toEqual({ status: "completed" });
    expect(queryClient.getQueryState(["guide", "bookings"])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(["guide", "calendar", "a", "b"])?.isInvalidated).toBe(true);
  });

  it("cancels with the guide's reason and returns whether a refund was asked for", async () => {
    let sent: unknown = null;
    server.use(
      http.post(apiUrl("/bookings/guide/b1/cancel"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ booking_status: "confirmed", request: { id: "r1" } });
      }),
    );
    const { result } = renderHookWithProviders(() => useCancelBooking());
    const out = await act(() => result.current.mutateAsync({ id: "b1", reason: "Boat repairs" }));
    expect(sent).toEqual({ reason: "Boat repairs" });
    expect(out.request?.id).toBe("r1");
  });
});
