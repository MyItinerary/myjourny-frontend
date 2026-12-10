import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useBookingTicketViewModel } from "./use-booking-ticket-view-model";

const ID = "ab12cd34-0000-4000-8000-000000000001";

describe("useBookingTicketViewModel", () => {
  it("tells the traveller to show the ticket on arrival", () => {
    const { result } = renderHook(() => useBookingTicketViewModel({ id: ID, check_in_token: "a.b.c" }));
    expect(result.current.ticket?.state).toBe("ready");
    expect(result.current.note).toMatch(/Show this to your host/);
  });

  it("explains a no-show and where to go if it's wrong", () => {
    const { result } = renderHook(() => useBookingTicketViewModel({ id: ID, no_show_at: "2026-12-10T09:00:00" }));
    expect(result.current.note).toMatch(/contact MyJourny support/);
  });

  it("shows nothing before the booking loads", () => {
    const { result } = renderHook(() => useBookingTicketViewModel(null));
    expect(result.current).toEqual({ ticket: null, note: "" });
  });
});
