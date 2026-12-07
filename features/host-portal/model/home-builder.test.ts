import { describe, expect, it } from "vitest";

import type { HostBooking } from "./bookings.types";
import type { HostEarnings } from "./earnings.types";
import { buildHostHome } from "./home-builder";
import type { HostListing } from "./listings.types";

const TODAY = "2026-09-19";
const L = (over: Partial<HostListing>): HostListing => ({ id: "l1", imageUrl: "/a.jpg", title: "Kayak", sub: "Lagos · 3 hours", cat: "", subcat: "", status: "Live", price: 10000, next: "-", bookings: "-", rating: "-", future: 0, ...over });
const B = (over: Partial<HostBooking>): HostBooking => ({ id: "b1", tab: "Upcoming", when: "later", listing: "Kayak", guests: 2, sortDate: "2026-09-25", netValue: 17000, date: "Fri 25 Sept", ...over }) as HostBooking;
const earnings: HostEarnings = {
  totals: [{ currency: "NGN", earned: "300000", pending: "68000", paid_out: "232000" }],
  bookings: [
    { booking_id: "1", experience_title: "Kayak", session_at: "2026-09-02T10:00:00", currency: "NGN", earned: "100000", pending: "0", paid_out: "100000", payout_status: "paid" },
    { booking_id: "2", experience_title: "Kayak", session_at: "2026-08-10T10:00:00Z", currency: "NGN", earned: "60000", pending: "0", paid_out: "60000", payout_status: "paid" },
    { booking_id: "3", experience_title: "Kayak", session_at: "2026-09-05T10:00:00Z", currency: "USD", earned: "999", pending: "0", paid_out: "0", payout_status: "pending" },
  ],
};
const build = (over: Partial<Parameters<typeof buildHostHome>[0]> = {}) => buildHostHome({ listings: [L({})], bookings: [], earnings: undefined, today: TODAY, ...over });

describe("buildHostHome", () => {
  it("counts upcoming bookings and tomorrow's guests", () => {
    const home = build({ bookings: [B({}), B({ id: "b2", when: "tomorrow", sortDate: "2026-09-20", guests: 3 }), B({ id: "b3", tab: "Completed", sortDate: "2026-09-01" })] });
    expect(home.stats[0]).toMatchObject({ value: "2", note: "3 guests tomorrow" });
  });

  it("says nothing is booked for tomorrow when that is so", () => {
    expect(build().stats[0]).toMatchObject({ value: "0", note: "Nobody booked for tomorrow" });
  });

  it("earns this month from the ledger in Naira only, and compares with last month", () => {
    const [, month, waiting] = build({ earnings }).stats;
    expect(month).toEqual({ label: "Earned this month", value: "₦100,000", note: "up from ₦60,000 in Aug", tone: "green" });
    expect(waiting).toMatchObject({ value: "₦68,000", note: "₦232,000 paid out so far" });
  });

  it("shows zeros, not invented numbers, with no earnings", () => {
    const [, month, waiting] = build().stats;
    expect(month).toMatchObject({ value: "₦0", note: "Nothing earned last month", tone: "muted" });
    expect(waiting).toMatchObject({ value: "₦0", note: "Nothing paid out yet" });
  });

  it("averages the ratings that exist", () => {
    expect(build({ listings: [L({ rating: "4.0" }), L({ id: "l2", rating: "5.0" }), L({ id: "l3", rating: "-" })] }).stats[3]).toMatchObject({ value: "4.5", note: "across 2 rated experiences" });
    expect(build().stats[3]).toMatchObject({ value: "-", note: "No ratings yet" });
  });

  it("flags listings that can't go live, leading to the right place", () => {
    const home = build({ listings: [L({ id: "d", status: "Draft", title: "Walk" }), L({ id: "r", status: "Rejected", title: "Tour", note: "Use your own photo" }), L({ id: "ok" })] });
    expect(home.attention.map((a) => [a.id, a.title, a.sub, a.action, a.urgent])).toEqual([
      ["d", "Walk isn't finished", "It can't go live until it is finished", "Finish it", false],
      ["r", "Tour is rejected", "Use your own photo", "Open", true],
    ]);
    expect(home.attention[0].href).toBe("/host/dashboard/listings/new?id=d");
    expect(home.attention[1].href).toBe("/host/dashboard/listings/r");
  });

  it("shows the first three listings", () => {
    const home = build({ listings: ["a", "b", "c", "d"].map((id) => L({ id })) });
    expect(home.listings.map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(home.listings[0].meta).toBe("Lagos · 3 hours · ₦10,000");
  });

  it("charts the last six months", () => {
    const { months, total } = build({ earnings }).earnings;
    expect(months.map((m) => m.month)).toEqual(["Apr", "May", "Jun", "Jul", "Aug", "Sep"]);
    expect(months.map((m) => m.amountK)).toEqual([0, 0, 0, 0, 60, 100]);
    expect(total).toBe("₦160,000");
  });

  it("picks the soonest upcoming booking as next, adding up that session's guests", () => {
    const home = build({ bookings: [B({ id: "x", sortDate: "2026-10-01" }), B({ id: "a", guests: 2 }), B({ id: "b", guests: 1, netValue: 8500 })] });
    expect(home.next).toMatchObject({ title: "Kayak", guests: "3 guests", payout: "₦25,500" });
  });

  it("has no next experience when nothing is coming up, and no invented reviews", () => {
    const home = build({ bookings: [B({ tab: "Completed", sortDate: "2026-09-01" })] });
    expect(home.next).toBeNull();
    expect(home.reviews).toEqual([]);
  });
});
