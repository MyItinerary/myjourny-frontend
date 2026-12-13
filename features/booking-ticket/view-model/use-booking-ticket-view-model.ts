import { useMemo } from "react";

import { toBookingTicket } from "../model/booking-ticket";
import type { BookingTicket, BookingTicketSource } from "../model/booking-ticket.types";

export type BookingTicketViewModel = { ticket: BookingTicket | null; note: string };

const NOTES: Record<BookingTicket["state"], string> = {
  ready: "Show this to your host when you arrive. If the QR won't scan, read them the code.",
  "checked-in": "You're checked in. Enjoy the experience.",
  "no-show": "Your host marked you as not turning up. If that's wrong, message them or contact MyJourny support.",
};

/** The traveller's ticket: a QR their host scans at the meeting point. */
export function useBookingTicketViewModel(booking: BookingTicketSource | null): BookingTicketViewModel {
  const ticket = useMemo(() => (booking ? toBookingTicket(booking) : null), [booking]);
  return { ticket, note: ticket ? NOTES[ticket.state] : "" };
}
