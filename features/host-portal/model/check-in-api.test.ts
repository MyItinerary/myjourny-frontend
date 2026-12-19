import { act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useCheckIn, useNoShow } from "./check-in-api";

const BOOKING = { id: "b1", status: "confirmed", payment_status: "paid", created_at: "2026-12-01T10:00:00" };

describe("check-in api", () => {
  it("checks a guest in by token or code and refreshes bookings and the calendar", async () => {
    const sent: unknown[] = [];
    server.use(
      http.post(apiUrl("/bookings/guide/check-in"), async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...BOOKING, checked_in_at: "2026-12-10T08:00:00" });
      }),
    );
    const { result, queryClient } = renderHookWithProviders(() => useCheckIn());
    queryClient.setQueryData(["guide", "bookings"], { pages: [] });
    queryClient.setQueryData(["guide", "calendar", "a", "b"], { sessions: [] });

    const out = await act(() => result.current.mutateAsync({ code: "AB12CD34" }));
    await act(() => result.current.mutateAsync({ token: "a.b.c" }));

    expect(out.checked_in_at).toBe("2026-12-10T08:00:00");
    expect(sent).toEqual([{ code: "AB12CD34" }, { token: "a.b.c" }]);
    expect(queryClient.getQueryState(["guide", "bookings"])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(["guide", "calendar", "a", "b"])?.isInvalidated).toBe(true);
  });

  it("reports a no-show, and takes it back", async () => {
    const calls: string[] = [];
    server.use(
      http.post(apiUrl("/bookings/guide/b1/no-show"), () => (calls.push("POST"), HttpResponse.json(BOOKING))),
      http.delete(apiUrl("/bookings/guide/b1/no-show"), () => (calls.push("DELETE"), HttpResponse.json(BOOKING))),
    );
    const { result } = renderHookWithProviders(() => useNoShow());
    await act(() => result.current.mutateAsync({ id: "b1" }));
    await act(() => result.current.mutateAsync({ id: "b1", undo: true }));
    expect(calls).toEqual(["POST", "DELETE"]);
  });
});
