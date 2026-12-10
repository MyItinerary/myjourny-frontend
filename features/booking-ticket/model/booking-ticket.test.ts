import { describe, expect, it } from "vitest";

import { ticketCode, toBookingTicket } from "./booking-ticket";

const ID = "ab12cd34-0000-4000-8000-000000000001";

describe("toBookingTicket", () => {
  it("shows the QR and code for a paid, confirmed booking", () => {
    expect(toBookingTicket({ id: ID, check_in_token: "a.b.c" })).toEqual({ state: "ready", token: "a.b.c", code: "AB12CD34" });
  });

  it("has no ticket without a token: unpaid, cancelled, or an older itin", () => {
    expect(toBookingTicket({ id: ID })).toBeNull();
    expect(toBookingTicket({ id: ID, check_in_token: null })).toBeNull();
  });

  it("says when the guest is checked in, or was marked a no-show", () => {
    expect(toBookingTicket({ id: ID, check_in_token: "a.b.c", checked_in_at: "2026-12-10T08:00:00" })).toEqual({ state: "checked-in", code: "AB12CD34" });
    expect(toBookingTicket({ id: ID, check_in_token: "a.b.c", no_show_at: "2026-12-10T09:00:00" })).toEqual({ state: "no-show", code: "AB12CD34" });
  });

  it("uses the same code as the booking page", () => {
    expect(ticketCode(ID)).toBe("AB12CD34");
  });
});
