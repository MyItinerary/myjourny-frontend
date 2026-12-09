import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { earningsByMonth, toHostHomeData, useHostHome } from "./home-data";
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
  {
    id: "exp-1", status: "ACTIVE", title: "Lagos with Tunde", city: "Lagos", cover_image_url: "/lagos.jpg",
    meeting_landmark: "the yellow gate beside Freedom Park",
  },
];

const line = (session_at: string | null, earned: string, currency = "NGN", experience_title = "Lagos with Tunde") => ({
  booking_id: `${session_at}-${earned}`, experience_title, session_at, currency, earned,
});
const earningLines = [line("2026-12-01T12:09:00", "25500.00"), line("2026-12-01T12:09:00", "8500.00"), line("2026-11-14T09:00:00", "40000.00")];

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
    http.get(apiUrl("/guide/earnings"), () => HttpResponse.json({ totals: [], bookings: earningLines })),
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
    await waitFor(() => {
      if (result.current.state.kind !== "full") throw new Error("Expected populated dashboard");
      expect(result.current.state.data.next).toMatchObject({
        title: "Lagos with Tunde",
        guests: "3 guests",
        payout: expect.stringMatching(/34,000/),
        meeting: "Meeting at the yellow gate beside Freedom Park",
        href: "/host/dashboard/bookings",
      });
    });
    if (result.current.state.kind !== "full") throw new Error("Expected populated dashboard");
    expect(result.current.state.data.reviews[0]).toMatchObject({ id: "review-1", name: "Ada Guest", stars: 5 });
    expect(result.current.state.data.earnings.currency).toBe("NGN");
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

  it("ignores the preview in production and loads the host's real Home", async () => {
    vi.stubEnv("NODE_ENV", "production");
    serveDashboard();
    const { result } = renderHookWithProviders(() => useHostHome("full"));
    expect(result.current.state.kind).toBe("loading");
    await waitFor(() => expect(result.current.state.kind).toBe("full"));
    if (result.current.state.kind !== "full") throw new Error("Expected populated dashboard");
    expect(result.current.state.data.listings[0].title).toBe("Lagos with Tunde");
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

describe("toHostHomeData", () => {
  it("counts earnings dated by the session's end time towards the next session's payout", () => {
    const data = toHostHomeData(dashboard, experiences as never, [line("2026-12-01T14:09:00", "12000.00")]);
    expect(data.next?.payout).toMatch(/12,000/);
  });

  it("leaves archived listings off Home", () => {
    const archived = { ...experiences[0], id: "exp-0", title: "Old walk", archived_at: "2026-11-01T09:00:00" };
    const data = toHostHomeData(dashboard, [archived, ...experiences] as never);
    expect(data.listings.map((l) => l.id)).toEqual(["exp-1"]);
  });

  it("gives two sessions of the same listing starting soon different ids", () => {
    const soon = (starts_at: string): GuideDashboard["needs_you"][number] => ({
      type: "session_starting_soon", title: "Session starting soon", message: null, experience_id: "exp-1",
      experience_title: "Lagos with Tunde", starts_at, missing_details: [],
    });
    const data = toHostHomeData(
      { ...dashboard, needs_you: [soon("2026-12-01T09:00:00"), soon("2026-12-01T15:00:00")] },
      experiences as never,
    );
    expect(new Set(data.attention.map((a) => a.id)).size).toBe(2);
  });
});

describe("earningsByMonth", () => {
  const now = new Date(2026, 11, 2);

  it("adds up the last six months by session month, in the currency earned most", () => {
    const chart = earningsByMonth(
      [...earningLines, line("2026-12-20T09:00:00", "5000.00", "USD"), line("2026-05-01T09:00:00", "99000.00")],
      now,
    );
    expect(chart.currency).toBe("NGN");
    expect(chart.months.map((m) => m.month)).toEqual(["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]);
    expect(chart.months.map((m) => m.amountK)).toEqual([0, 0, 0, 0, 40, 34]);
    expect(chart.months[5].label).toBe("₦34k");
    expect(chart.total).toMatch(/74,000/);
  });

  it("draws six empty months for a host with no earnings yet", () => {
    const chart = earningsByMonth([], now);
    expect(chart.months.every((m) => m.amountK === 0)).toBe(true);
    expect(chart.total).toMatch(/0/);
  });

  it("labels bars in another currency when that's what the host earns in", () => {
    const chart = earningsByMonth([line("2026-12-01T09:00:00", "2000.00", "USD")], now);
    expect(chart.months[5].label).toMatch(/2k$/);
    expect(chart.months[5].label).not.toContain("₦");
  });

  it("picks the currency from the six months on the chart", () => {
    const chart = earningsByMonth([line("2025-10-01T09:00:00", "500000.00", "USD"), line("2026-11-10T09:00:00", "80000.00")], now);
    expect(chart.currency).toBe("NGN");
    expect(chart.months[4].amountK).toBe(80);
  });

  it("still draws and labels months under 1,000", () => {
    const chart = earningsByMonth([line("2026-11-10T09:00:00", "300.00", "USD"), line("2026-12-01T09:00:00", "1450.00", "USD")], now);
    expect(chart.months[4].amountK).toBeGreaterThan(0);
    expect(chart.months[4].label).toMatch(/\$300$/);
    expect(chart.months[5].label).toMatch(/\$1\.5k$/);
  });
});
