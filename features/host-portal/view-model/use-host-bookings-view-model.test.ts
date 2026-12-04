import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostBookingsViewModel } from "./use-host-bookings-view-model";

const nav = vi.hoisted(() => ({ preview: "full" as string | null, booking: null as string | null }));
vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams([nav.preview ? `preview=${nav.preview}` : "", nav.booking ? `booking=${nav.booking}` : ""].filter(Boolean).join("&")),
}));
const toast = vi.hoisted(() => ({ info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("../model/host-access", () => ({ useHostAccess: () => "approved" }));

// Today is Saturday 19 September 2026.
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 8, 19, 10, 0));
  nav.preview = "full";
  nav.booking = null;
  toast.info.mockReset();
});
afterEach(() => vi.useRealTimers());

const render = () => renderHookWithProviders(() => useHostBookingsViewModel()).result;
const names = (result: { current: ReturnType<typeof useHostBookingsViewModel> }) => result.current.rows.map((r) => r.booking.name);

describe("a link from Home", () => {
  it("opens the booking named in the URL", () => {
    nav.booking = "b1";
    expect(render().current.detail?.booking.name).toBe("Amaka Eze");
  });
});

describe("the table", () => {
  it("lists every booking, requests first, with the page summary", () => {
    const result = render();

    expect(result.current.header).toMatchObject({ title: "Bookings", subtitle: "2 requests waiting on you" });
    expect(result.current.resultLine).toBe("All 6 bookings");
    expect(names(result)).toEqual(["Amaka Eze", "Chidi Okafor", "Ifeoma Adeyemi", "Yemi Balogun", "Segun Olaniyi", "Bisi Lawal"]);
    expect(result.current.rows[0].chip).toBe("In review");
    expect(result.current.rows[2].chip).toBe("Live");
    expect(result.current.scanHref).toBe("/host/dashboard/bookings/scan");
    expect(result.current.none).toBe(false);
  });

  it("is empty with no bookings, and offers no Requests filter outside the preview", async () => {
    nav.preview = null;
    server.use(http.get(apiUrl("/bookings/guide"), () => HttpResponse.json({ items: [], total: 0, limit: 20, page: 1, has_more: false })));
    vi.useRealTimers();
    const result = render();
    expect(result.current.loading).toBe(true);
    expect(result.current.none).toBe(false);
    await waitFor(() => expect(result.current.none).toBe(true));
    expect(result.current.header.subtitle).toBe("No bookings yet");
    expect(result.current.rows).toEqual([]);
    expect(result.current.groups[0].options.map((o) => o.value)).toEqual(["Upcoming", "Completed", "Cancelled"]);
    expect(result.current.groups[1].options).toEqual([]);
  });
});

const PAGE_TWO_ID = "ab12cd34-0000-4000-8000-000000000002";
const guideBooking = (id: string, name: string) => ({
  id, status: "confirmed", payment_status: "paid", payout_status: "pending", experience_id: "exp-1",
  experience_title: "Lagoon kayak", requested_datetime: "2099-03-07T07:30:00", party_size: 1, price_total: "10000.00",
  guide_earnings_amount: "8500.00", line_items: [], guest: { name, avatar_url: null, phone: null }, created_at: "2026-11-01T10:00:00",
});
/** Real bookings, one per page: Amaka on page 1, Tobi on page 2 (or a 500 there). Returns the pages asked for. */
function serveTwoPages({ pageTwoFails = false } = {}) {
  nav.preview = null;
  vi.useRealTimers();
  const requested: string[] = [];
  server.use(http.get(apiUrl("/bookings/guide"), ({ request }) => {
    const page = new URL(request.url).searchParams.get("page") ?? "1";
    requested.push(page);
    if (page !== "1" && pageTwoFails) return HttpResponse.json({ detail: "Unavailable" }, { status: 500 });
    const item = page === "1" ? guideBooking("ab12cd34-0000-4000-8000-000000000001", "Amaka Eze") : guideBooking(PAGE_TWO_ID, "Tobi Ade");
    return HttpResponse.json({ items: [item], total: 2, limit: 1, page: Number(page), has_more: page === "1" });
  }));
  return requested;
}

describe("bookings past the first page", () => {
  it("opens a linked booking that is on a later page", async () => {
    const requested = serveTwoPages();
    nav.booking = PAGE_TWO_ID;
    const result = render();
    await waitFor(() => expect(result.current.detail?.booking.name).toBe("Tobi Ade"));
    expect(requested).toEqual(["1", "2"]);
  });

  it("stops loading on its own when a later page fails", async () => {
    const requested = serveTwoPages({ pageTwoFails: true });
    const result = render();
    await waitFor(() => expect(names(result)).toEqual(["Amaka Eze"]));
    act(() => result.current.onQuery("Tobi"));
    await waitFor(() => expect(requested.filter((p) => p === "2").length).toBeGreaterThan(0));
    await new Promise((r) => setTimeout(r, 3000));
    // One try plus the query's own retry, and no more.
    expect(requested.filter((p) => p === "2").length).toBeLessThanOrEqual(2);
  }, 10000);
});

describe("search and filters", () => {
  it("loads every page while a search is on, so it finds bookings not loaded yet", async () => {
    const requested = serveTwoPages();
    const result = render();
    await waitFor(() => expect(names(result)).toEqual(["Amaka Eze"]));
    expect(requested).toEqual(["1"]);

    act(() => result.current.onQuery("Tobi"));
    await waitFor(() => expect(names(result)).toEqual(["Tobi Ade"]));
    expect(requested).toEqual(["1", "2"]);
  });

  it("searches by guest or reference", () => {
    const result = render();
    act(() => result.current.onQuery("mj-4488"));
    expect(names(result)).toEqual(["Yemi Balogun"]);
    expect(result.current.resultLine).toBe("1 booking");
    expect(result.current.hasFilters).toBe(true);
  });

  it("describes and applies each filter", () => {
    const result = render();
    const group = (key: string) => result.current.groups.find((g) => g.key === key)!;
    expect(result.current.groups.map((g) => [g.key, g.anyLabel])).toEqual([
      ["status", "Any status"],
      ["listing", "Any experience"],
      ["when", "All dates"],
    ]);
    expect(group("listing").options.map((o) => o.value)).toEqual(["Lagos Island Photowalk", "Freedom Park Portraits"]);

    act(() => result.current.onPick("status", "Upcoming"));
    expect(names(result)).toEqual(["Ifeoma Adeyemi", "Yemi Balogun"]);
    expect(group("status")).toMatchObject({ current: "Upcoming", active: true });

    act(() => result.current.onPick("listing", "Freedom Park Portraits"));
    expect(names(result)).toEqual(["Yemi Balogun"]);

    act(() => result.current.onPick("when", "Tomorrow"));
    expect(result.current.none).toBe(true);
    expect(group("when")).toMatchObject({ current: "Tomorrow", active: true });
  });

  it("clears everything, from either button", () => {
    const result = render();
    act(() => result.current.onPick("status", "Cancelled"));
    act(() => result.current.onQuery("x"));
    act(() => result.current.onClearFilters());
    expect(result.current.hasFilters).toBe(false);
    expect(result.current.rows).toHaveLength(6);

    act(() => result.current.onPick("when", "Today"));
    expect(result.current.none).toBe(true);
    act(() => result.current.onShowEverything());
    expect(result.current.rows).toHaveLength(6);
    expect(result.current.groups[2]).toMatchObject({ current: "Any", active: false });
  });
});

describe("a booking", () => {
  it("opens a request with its answer buttons, and closes", () => {
    const result = render();
    expect(result.current.detail).toBeNull();

    act(() => result.current.onOpen("b1"));

    expect(result.current.detail).toMatchObject({ acceptLabel: "Accept, 2 places", canCheckIn: false });
    expect(result.current.detail!.booking.deadline).toBe("You have 2 hours to answer this");

    act(() => result.current.onCloseDetail());
    expect(result.current.detail).toBeNull();
  });

  it("says place for a single guest, and lets an upcoming booking be scanned in", () => {
    const result = render();
    act(() => result.current.onOpen("b3"));
    expect(result.current.detail).toMatchObject({ canCheckIn: true, scanHref: "/host/dashboard/bookings/scan", chip: "Live" });

    act(() => result.current.onOpen("b5"));
    expect(result.current.detail).toMatchObject({ acceptLabel: "Accept, 1 place", canCheckIn: false, chip: "Rejected" });
  });

  it("says answering and reporting aren't connected yet", () => {
    const result = render();
    act(() => result.current.onAccept());
    act(() => result.current.onSayNo());
    act(() => result.current.onReportNoShow());
    expect(toast.info).toHaveBeenCalledTimes(3);
  });
});
