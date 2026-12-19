import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostCalendarViewModel } from "./use-host-calendar-view-model";

const nav = vi.hoisted(() => ({ preview: "full" as string | null }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.preview ? `preview=${nav.preview}` : ""),
}));
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("../model/host-access", () => ({ useHostAccess: () => "approved" }));

// Today is Saturday 19 September 2026, so the sample dates are 20, 21, 26 and 27,
// and 30 September and 1 October are blocked.
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 8, 19, 10, 0));
  nav.preview = "full";
  Object.values(toast).forEach((fn) => fn.mockReset());
});
afterEach(() => vi.useRealTimers());

const render = () => renderHookWithProviders(() => useHostCalendarViewModel()).result;
const cell = (result: ReturnType<typeof render>, date: string) => result.current.cells.find((c) => c.date === date)!;

describe("the month", () => {
  it("shows September 2026, Monday first, with today marked and earlier dates past", () => {
    const result = render();

    expect(result.current.ready).toBe(true);
    expect(result.current.title).toBe("September 2026");
    expect(result.current.weekdays[0]).toBe("Mon");
    expect(result.current.cells).toHaveLength(35);
    expect(cell(result, "2026-09-19")).toMatchObject({ today: true, past: false });
    expect(cell(result, "2026-09-18")).toMatchObject({ today: false, past: true });
  });

  it("puts the sample dates on it, sold out in blue and booked in red", () => {
    const result = render();

    expect(cell(result, "2026-09-20")).toMatchObject({ tone: "booked" });
    expect(cell(result, "2026-09-20").events[0].title).toBe("Photowalk 16:00");
    expect(cell(result, "2026-09-21").tone).toBe("sold-out");
    expect(cell(result, "2026-09-22").tone).toBe("none");
    expect(cell(result, "2026-09-30").blocked).toBe(true);
    expect(cell(result, "2026-09-20").label).toBe("Sunday 20 September, 1 event");
    expect(cell(result, "2026-09-30").label).toBe("Wednesday 30 September, blocked");
  });

  it("summarises the page header and the footer", () => {
    const result = render();
    expect(result.current.header.title).toBe("Calendar");
    expect(result.current.header.subtitle).toBe("September 2026 · 4 dates booked");
    expect(result.current.totals).toBe("4 dates with guests · 19 guests expected · 1 blocked");
  });

  it("is empty with nothing to show", () => {
    nav.preview = null;
    server.use(http.get(apiUrl("/guide/calendar"), () => HttpResponse.json({ sessions: [], blocked_dates: [] })));
    const result = render();
    expect(result.current.header.subtitle).toBe("September 2026 · 0 dates booked");
    expect(result.current.cells.every((c) => c.events.length === 0 && !c.blocked)).toBe(true);
  });

  it("moves between months", () => {
    const result = render();
    act(() => result.current.onNext());
    expect(result.current.title).toBe("October 2026");
    expect(cell(result, "2026-10-01").blocked).toBe(true);
    act(() => result.current.onPrev());
    act(() => result.current.onPrev());
    expect(result.current.title).toBe("August 2026");
  });

  it("hints at how to block dates from the header button", () => {
    const result = render();
    act(() => result.current.header.actions[0].onClick?.());
    expect(toast.info).toHaveBeenCalledWith(expect.stringContaining("press and drag"));
  });
});

describe("the week and list views", () => {
  it("shows the week, Monday to Sunday, and steps by weeks", () => {
    const result = render();
    act(() => result.current.onView("week"));

    expect(result.current.title).toBe("14 – 20 September 2026");
    expect(result.current.cells.map((c) => c.day)).toEqual([14, 15, 16, 17, 18, 19, 20]);
    expect(result.current.totals).toBe("1 date with guests · 6 guests expected · 0 blocked");

    act(() => result.current.onNext());
    expect(result.current.title).toBe("21 – 27 September 2026");
    act(() => result.current.onPrev());
    act(() => result.current.onPrev());
    expect(result.current.title).toBe("7 – 13 September 2026");
  });

  it("lists the dates with guests or blocked, in order", () => {
    const result = render();
    act(() => result.current.onView("list"));

    expect(result.current.listRows.map((r) => r.title)).toEqual(["Sun 20 Sept", "Mon 21 Sept", "Sat 26 Sept", "Sun 27 Sept", "Wed 30 Sept"]);
    expect(result.current.listRows[4]).toMatchObject({ blocked: true, events: [] });
  });
});

describe("a date", () => {
  it("opens its panel with what runs on it, and closes", () => {
    const result = render();
    act(() => result.current.onCellUp("2026-09-20"));

    expect(result.current.panel).toMatchObject({
      title: "Sunday 20 September",
      subtitle: "1 experience runs on this date",
      blocked: false,
      blockLabel: "Block this date",
    });
    expect(result.current.panel!.events[0]).toMatchObject({
      title: "Photowalk 16:00",
      note: "6 of 8 guests",
      guestListHref: "/host/dashboard/bookings",
      scanHref: "/host/dashboard/bookings/scan",
    });

    act(() => result.current.onClosePanel());
    expect(result.current.panel).toBeNull();
  });

  it("opens from the keyboard and from the list", () => {
    const result = render();
    act(() => result.current.onCellKey("2026-09-22"));
    expect(result.current.panel!.title).toBe("Tuesday 22 September");
    act(() => result.current.onOpenDay("2026-09-23"));
    expect(result.current.panel!.title).toBe("Wednesday 23 September");
  });

  it("says when nobody has booked", () => {
    const result = render();
    act(() => result.current.onCellUp("2026-09-22"));
    expect(result.current.panel).toMatchObject({ events: [], subtitle: null });
  });

  it("blocks a date, and opens it again", () => {
    const result = render();
    act(() => result.current.onCellUp("2026-09-23"));
    act(() => result.current.onToggleBlock());
    expect(cell(result, "2026-09-23").blocked).toBe(true);
    expect(result.current.panel).toMatchObject({ blocked: true, blockLabel: "Open this date again", subtitle: "Blocked. Nobody new can book this date." });
    expect(result.current.totals).toContain("2 blocked");

    act(() => result.current.onToggleBlock());
    expect(cell(result, "2026-09-23").blocked).toBe(false);
  });

  it("can open a blocked date from the sample again", () => {
    const result = render();
    act(() => result.current.onCellUp("2026-09-30"));
    act(() => result.current.onToggleBlock());
    expect(cell(result, "2026-09-30").blocked).toBe(false);
  });

  it("won't block a date that has already passed", () => {
    const result = render();
    act(() => result.current.onCellUp("2026-09-10"));
    expect(result.current.panel!.past).toBe(true);
    act(() => result.current.onToggleBlock());
    expect(cell(result, "2026-09-10").blocked).toBe(false);
  });

  it("does nothing to toggle with no date open", () => {
    const result = render();
    act(() => result.current.onToggleBlock());
    expect(result.current.totals).toContain("1 blocked");
  });
});

describe("dragging across dates", () => {
  it("highlights the stretch while dragging, then blocks it on release", () => {
    const result = render();
    act(() => result.current.onCellDown("2026-09-23"));
    act(() => result.current.onCellEnter("2026-09-25"));
    expect(["2026-09-23", "2026-09-24", "2026-09-25"].map((d) => cell(result, d).dragging)).toEqual([true, true, true]);
    expect(cell(result, "2026-09-26").dragging).toBe(false);

    act(() => result.current.onCellUp("2026-09-25"));

    expect(["2026-09-23", "2026-09-24", "2026-09-25"].map((d) => cell(result, d).blocked)).toEqual([true, true, true]);
    expect(result.current.panel).toBeNull();
    expect(cell(result, "2026-09-23").dragging).toBe(false);
  });

  it("drags backwards, skips dates already blocked and dates that have passed", () => {
    const result = render();
    act(() => result.current.onCellDown("2026-09-21"));
    act(() => result.current.onCellEnter("2026-09-17"));
    act(() => result.current.onCellUp("2026-09-17"));

    expect(cell(result, "2026-09-17").blocked).toBe(false);
    expect(cell(result, "2026-09-18").blocked).toBe(false);
    expect(["2026-09-19", "2026-09-20", "2026-09-21"].map((d) => cell(result, d).blocked)).toEqual([true, true, true]);

    // 30 September is already blocked: not added twice.
    act(() => result.current.onCellDown("2026-09-29"));
    act(() => result.current.onCellEnter("2026-10-01"));
    expect(result.current.cells.filter((c) => c.dragging)).toHaveLength(2);
    act(() => result.current.onCellUp("2026-10-01"));
    expect(result.current.totals).toContain("blocked");
  });

  it("a click without dragging opens the day instead", () => {
    const result = render();
    act(() => result.current.onCellDown("2026-09-22"));
    act(() => result.current.onCellUp("2026-09-22"));
    expect(result.current.panel!.title).toBe("Tuesday 22 September");
  });

  it("lets go of a drag that ends outside the grid", () => {
    const result = render();
    act(() => result.current.onCellDown("2026-09-23"));
    act(() => result.current.onCellEnter("2026-09-24"));
    act(() => result.current.onEndDrag());

    expect(result.current.cells.some((c) => c.dragging)).toBe(false);
    expect(cell(result, "2026-09-23").blocked).toBe(false);
  });

  it("ignores moving over dates when no drag started", () => {
    const result = render();
    act(() => result.current.onCellEnter("2026-09-24"));
    expect(result.current.cells.some((c) => c.dragging)).toBe(false);
  });
});

describe("a host's real calendar", () => {
  let calendar: { sessions: unknown[]; blocked_dates: string[] };
  let blockBodies: unknown[];
  let blockReply: () => Response;
  let unblocked: string[];

  beforeEach(() => {
    nav.preview = null;
    calendar = {
      sessions: [
        {
          experience_id: "kayak", experience_title: "Sunset Kayak", starts_at: "2026-09-26T16:00:00Z",
          local_date: "2026-09-26", local_time: "17:00:00", capacity: 6, confirmed: 6, held: 0,
          seats_left: 0, bookings_count: 2, blocked: false,
        },
      ],
      blocked_dates: ["2026-09-28"],
    };
    blockBodies = [];
    unblocked = [];
    blockReply = () => HttpResponse.json({ blocked_dates: [], cancelled: 0, refund_requests: 0 }, { status: 201 });
    server.use(
      http.get(apiUrl("/guide/calendar"), () => HttpResponse.json(calendar)),
      http.post(apiUrl("/guide/calendar/blocks"), async ({ request }) => {
        blockBodies.push(await request.json());
        return blockReply();
      }),
      http.delete(apiUrl("/guide/calendar/blocks/:day"), ({ params }) => {
        unblocked.push(String(params.day));
        return new HttpResponse(null, { status: 204 });
      }),
    );
  });

  it("shows booked sessions and blocked days from itin", async () => {
    const result = render();
    await waitFor(() => expect(cell(result, "2026-09-26").tone).toBe("sold-out"));
    expect(cell(result, "2026-09-26").events[0]).toMatchObject({ title: "Sunset Kayak 17:00", note: "6 of 6 guests" });
    expect(cell(result, "2026-09-28").blocked).toBe(true);
  });

  it("saves a blocked date", async () => {
    const result = render();
    await waitFor(() => expect(cell(result, "2026-09-28").blocked).toBe(true));
    act(() => result.current.onCellUp("2026-09-23"));
    act(() => result.current.onToggleBlock());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Date blocked."));
    expect(blockBodies).toEqual([{ dates: ["2026-09-23"], cancel_bookings: false }]);
  });

  it("warns before cancelling bookings, and blocks anyway when asked", async () => {
    blockReply = () =>
      blockBodies.length === 1
        ? HttpResponse.json({ detail: { message: "2 upcoming bookings", affected_bookings: 2 } }, { status: 409 })
        : HttpResponse.json({ blocked_dates: ["2026-09-26"], cancelled: 1, refund_requests: 1 }, { status: 201 });
    const result = render();
    await waitFor(() => expect(cell(result, "2026-09-26").tone).toBe("sold-out"));
    act(() => result.current.onCellUp("2026-09-26"));
    act(() => result.current.onToggleBlock());

    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    const [message, options] = toast.warning.mock.calls[0];
    expect(message).toContain("2 bookings are on this date");
    act(() => options.action.onClick());

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Date blocked. 2 bookings were cancelled; paid guests get a full refund."),
    );
    expect(blockBodies[1]).toEqual({ dates: ["2026-09-26"], cancel_bookings: true });
  });

  it("says when blocking fails for another reason", async () => {
    blockReply = () => HttpResponse.json({ detail: "boom" }, { status: 500 });
    const result = render();
    await waitFor(() => expect(cell(result, "2026-09-28").blocked).toBe(true));
    act(() => result.current.onCellUp("2026-09-23"));
    act(() => result.current.onToggleBlock());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't block those dates. Please try again."));
  });

  it("opens a blocked date again", async () => {
    const result = render();
    await waitFor(() => expect(cell(result, "2026-09-28").blocked).toBe(true));
    act(() => result.current.onCellUp("2026-09-28"));
    act(() => result.current.onToggleBlock());
    await waitFor(() => expect(unblocked).toEqual(["2026-09-28"]));
    expect(toast.success).toHaveBeenCalledWith("Date open again.");
  });
});
