import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useGuideDashboard } from "./guide-dashboard";

describe("useGuideDashboard", () => {
  it("loads the signed-in guide's dashboard summary", async () => {
    const response = {
      generated_at: "2026-11-30T09:23:01.602751",
      upcoming_sessions: [],
      needs_you: [],
      earnings: [],
      counts: {
        listings: { total: 1, active: 1, inactive: 0, draft: 0 },
        bookings: { total: 2, upcoming: 2, completed: 0, cancelled: 0 },
      },
      reviews: { average_rating: 5, rating_count: 1, recent: [] },
    };
    server.use(http.get(apiUrl("/guide/dashboard"), () => HttpResponse.json(response)));

    const { result } = renderHookWithProviders(() => useGuideDashboard());

    await waitFor(() => expect(result.current.data).toEqual(response));
  });

  it("does not request the dashboard while disabled", () => {
    const { result } = renderHookWithProviders(() => useGuideDashboard(false));
    expect(result.current.fetchStatus).toBe("idle");
  });
});
