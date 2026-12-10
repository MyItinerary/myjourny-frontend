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
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() }));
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

describe("checking in and no-shows on real bookings", () => {
  const ID = "ab12cd34-0000-4000-8000-000000000001";
  function serve(over: Record<string, unknown>) {
    nav.preview = null;
    vi.useRealTimers();
    const today = new Date();
    const local = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const item = { ...guideBooking(ID, "Amaka Eze"), requested_datetime: `${local}T00:30:00`, ...over };
    server.use(http.get(apiUrl("/bookings/guide"), () => HttpResponse.json({ items: [item], total: 1, limit: 20, page: 1, has_more: false })));
  }
  async function opened() {
    const result = render();
    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    act(() => result.current.onOpen(ID));
    return result;
  }

  it("offers the scanner and a no-show on the session day", async () => {
    serve({});
    const result = await opened();
    expect(result.current.detail).toMatchObject({ canCheckIn: true, canReportNoShow: true, canUndoNoShow: false });
  });

  it("doesn't offer either for a session later on", async () => {
    serve({ requested_datetime: "2099-03-07T07:30:00" });
    const result = await opened();
    expect(result.current.detail).toMatchObject({ canCheckIn: false, canReportNoShow: false });
  });

  it("shows a checked-in guest as checked in, with nothing to do", async () => {
    serve({ checked_in_at: "2026-12-10T08:00:00" });
    const result = await opened();
    expect(result.current.detail).toMatchObject({ canCheckIn: false, canReportNoShow: false, chip: "Live" });
    expect(result.current.detail!.booking.status).toBe("Checked in");
  });

  it("reports a no-show and says the guide is still paid", async () => {
    serve({});
    let asked = "";
    server.use(http.post(apiUrl(`/bookings/guide/${ID}/no-show`), () => ((asked = "POST"), HttpResponse.json({ ...guideBooking(ID, "Amaka Eze"), no_show_at: "2026-12-10T09:00:00" }))));
    const result = await opened();
    act(() => result.current.onReportNoShow());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Amaka Eze is marked as a no-show. You're still paid for this booking."));
    expect(asked).toBe("POST");
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("says why itin refused a no-show", async () => {
    serve({});
    server.use(http.post(apiUrl(`/bookings/guide/${ID}/no-show`), () => HttpResponse.json({ detail: "You can report a no-show once the session has started." }, { status: 409 })));
    const result = await opened();
    act(() => result.current.onReportNoShow());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("You can report a no-show once the session has started."));
  });

  it("takes a no-show back", async () => {
    serve({ no_show_at: "2026-12-10T09:00:00" });
    let asked = "";
    server.use(http.delete(apiUrl(`/bookings/guide/${ID}/no-show`), () => ((asked = "DELETE"), HttpResponse.json(guideBooking(ID, "Amaka Eze")))));
    const result = await opened();
    expect(result.current.detail).toMatchObject({ canUndoNoShow: true, canReportNoShow: false, chip: "Rejected" });
    expect(result.current.detail!.booking.status).toBe("No show");
    act(() => result.current.onUndoNoShow());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("The no-show is taken back."));
    expect(asked).toBe("DELETE");
  });
});

describe("completing and cancelling real bookings", () => {
  const ID = "ab12cd34-0000-4000-8000-000000000001";
  // These compare against the real clock, so switch it back before building times.
  beforeEach(() => vi.useRealTimers());
  function serve(over: Record<string, unknown>) {
    nav.preview = null;
    vi.useRealTimers();
    const item = { ...guideBooking(ID, "Amaka Eze"), ...over };
    server.use(http.get(apiUrl("/bookings/guide"), () => HttpResponse.json({ items: [item], total: 1, limit: 20, page: 1, has_more: false })));
  }
  async function opened() {
    const result = render();
    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    act(() => result.current.onOpen(ID));
    return result;
  }
  const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString().slice(0, 19);

  it("offers to cancel before the session, and to complete only after it starts", async () => {
    serve({ requested_datetime: hoursFromNow(48) });
    const before = await opened();
    expect(before.current.detail).toMatchObject({ canCancel: true, canComplete: false });
  });

  it("marks a started session complete", async () => {
    serve({ requested_datetime: hoursFromNow(-3) });
    let sent: unknown = null;
    server.use(http.patch(apiUrl(`/bookings/guide/${ID}`), async ({ request }) => ((sent = await request.json()), HttpResponse.json(guideBooking(ID, "Amaka Eze")))));
    const result = await opened();
    expect(result.current.detail).toMatchObject({ canCancel: false, canComplete: true });
    act(() => result.current.onComplete());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Amaka Eze's booking is marked as complete."));
    expect(sent).toEqual({ status: "completed" });
  });

  it("cancels a paid booking with a reason and says MyJourny refunds the guest", async () => {
    serve({ requested_datetime: hoursFromNow(48) });
    let sent: unknown = null;
    server.use(
      http.post(apiUrl(`/bookings/guide/${ID}/cancel`), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ booking_status: "confirmed", request: { id: "r1" } });
      }),
    );
    const result = await opened();
    act(() => result.current.onStartCancel());
    expect(result.current.detail!.cancel).toMatchObject({ canConfirm: false, note: expect.stringMatching(/refunds Amaka Eze in full/) });
    act(() => result.current.onCancelReason("  The boat is being repaired  "));
    expect(result.current.detail!.cancel!.canConfirm).toBe(true);
    act(() => result.current.onConfirmCancel());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Cancelled. MyJourny will refund Amaka Eze in full and let them know."));
    expect(sent).toEqual({ reason: "The boat is being repaired" });
    expect(result.current.detail!.cancel).toBeNull();
  });

  it("keeps the form open and says why itin refused", async () => {
    serve({ requested_datetime: hoursFromNow(48) });
    server.use(http.post(apiUrl(`/bookings/guide/${ID}/cancel`), () => HttpResponse.json({ detail: "There's already an open request for this booking" }, { status: 409 })));
    const result = await opened();
    act(() => result.current.onStartCancel());
    act(() => result.current.onCancelReason("Boat repairs"));
    act(() => result.current.onConfirmCancel());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("There's already an open request for this booking"));
    expect(result.current.detail!.cancel).not.toBeNull();
    act(() => result.current.onKeepBooking());
    expect(result.current.detail!.cancel).toBeNull();
  });

  it("shows a booking waiting on MyJourny's refund as cancelling, with nothing to do", async () => {
    serve({ requested_datetime: hoursFromNow(48), cancellation_requested_at: "2026-12-09T10:00:00" });
    const result = await opened();
    expect(result.current.detail).toMatchObject({ canCancel: false, canComplete: false, chip: "In review" });
    expect(result.current.detail!.booking.status).toBe("Cancelling");
  });

  it("nothing to complete or cancel in the design preview", () => {
    const result = render();
    act(() => result.current.onOpen("b3"));
    expect(result.current.detail).toMatchObject({ canComplete: false, canCancel: false });
  });
});
