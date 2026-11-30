import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostHome } from "./home-data";
import type { GuideDashboard } from "./guide-dashboard.types";

const dashboard: GuideDashboard = {
  generated_at: "2026-11-30T09:23:01.602751",
  upcoming_sessions: [
    {
      experience_id: "exp-1",
      title: "Lagos with Tunde",
      starts_at: "2026-12-01T12:09:00",
      ends_at: "2026-12-01T14:09:00",
      timezone: "Africa/Lagos",
      booking_count: 2,
      guest_count: 3,
    },
  ],
  needs_you: [
    {
      type: "listing_missing_details",
      title: "Complete listing details",
      message: "Add these missing details to complete your listing.",
      experience_id: "exp-1",
      experience_title: "Lagos with Tunde",
      starts_at: null,
      missing_details: ["photo", "meeting_landmark"],
    },
  ],
  earnings: [{ currency: "NGN", earned: "900.00", pending: "300.00", paid_out: "600.00" }],
  counts: {
    listings: { total: 1, active: 1, inactive: 0, draft: 0 },
    bookings: { total: 2, upcoming: 2, completed: 0, cancelled: 0 },
  },
  reviews: {
    average_rating: 4.5,
    rating_count: 2,
    recent: [
      {
        id: "review-1",
        experience_id: "exp-1",
        experience_title: "Lagos with Tunde",
        author_name: "Ada Guest",
        author_avatar_url: null,
        rating: 5,
        comment: "A lovely walk.",
        created_at: "2026-11-29T10:00:00",
      },
    ],
  },
};

const experiences = [
  { id: "exp-1", status: "ACTIVE", title: "Lagos with Tunde", city: "Lagos", cover_image_url: "/lagos.jpg" },
];

const state = vi.hoisted(() => ({
  user: null as { fullName: string | null } | null,
}));
vi.mock("@/lib/auth/session-store", () => ({
  useSession: () => ({ user: state.user, hydrated: true }),
  getTokens: () => ({ accessToken: null, refreshToken: null }),
  setTokens: vi.fn(),
  clearAuth: vi.fn(),
}));

function serveDashboard(data: GuideDashboard = dashboard) {
  server.use(
    http.get(apiUrl("/guide/dashboard"), () => HttpResponse.json(data)),
    http.get(apiUrl("/guide/experiences"), () => HttpResponse.json(experiences)),
  );
}

beforeEach(() => {
  state.user = { fullName: "Tunde Bakare" };
});
afterEach(() => vi.unstubAllEnvs());

describe("useHostHome", () => {
  it("maps the dashboard and guide listings into the host overview", async () => {
    serveDashboard();
    const { result } = renderHookWithProviders(() => useHostHome(null));

    await waitFor(() => expect(result.current.state.kind).toBe("full"));
    if (result.current.state.kind !== "full") throw new Error("Expected populated dashboard");

    expect(result.current.firstName).toBe("Tunde");
    expect(result.current.state.data.stats.map((stat) => stat.value)).toEqual([
      "2",
      expect.stringMatching(/900/),
      expect.stringMatching(/300/),
      "4.5",
    ]);
    expect(result.current.state.data.attention[0]).toMatchObject({
      title: "Lagos with Tunde: Complete listing details",
      href: "/host/dashboard/listings/exp-1",
      action: "Fix listing",
    });
    expect(result.current.state.data.listings[0]).toMatchObject({
      title: "Lagos with Tunde",
      status: "Live",
      meta: "Lagos",
    });
    expect(result.current.state.data.next).toMatchObject({
      title: "Lagos with Tunde",
      guests: "3 guests",
      href: "/host/dashboard/bookings",
    });
    expect(result.current.state.data.reviews[0]).toMatchObject({ id: "review-1", name: "Ada Guest", stars: 5 });
    expect(result.current.state.data.earnings).toEqual([
      { currency: "NGN", earned: "₦900", pending: "₦300", paidOut: "₦600" },
    ]);
  });

  it("uses the empty dashboard state when the guide has no listings", async () => {
    serveDashboard({ ...dashboard, counts: { ...dashboard.counts, listings: { total: 0, active: 0, inactive: 0, draft: 0 } } });
    const { result } = renderHookWithProviders(() => useHostHome(null));

    await waitFor(() => expect(result.current.state.kind).toBe("empty"));
  });

  it("uses the design sample for the local full preview", () => {
    const { result } = renderHookWithProviders(() => useHostHome("full"));
    expect(result.current.state.kind).toBe("full");
  });

  it("has an error state when the dashboard request fails", async () => {
    server.use(
      http.get(apiUrl("/guide/dashboard"), () => HttpResponse.json({ detail: "Unavailable" }, { status: 500 })),
      http.get(apiUrl("/guide/experiences"), () => HttpResponse.json([])),
    );
    const { result } = renderHookWithProviders(() => useHostHome(null));
    await waitFor(() => expect(result.current.state.kind).toBe("error"));
  });

  it("has no first name without one on the account", async () => {
    state.user = null;
    serveDashboard();
    const { result } = renderHookWithProviders(() => useHostHome(null));
    expect(result.current.firstName).toBeNull();
    await waitFor(() => expect(result.current.state.kind).toBe("full"));
  });
});
