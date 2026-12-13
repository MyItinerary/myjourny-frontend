import type { BookingTicket, BookingTicketSource } from "./booking-ticket.types";

/** The 8-character code under the QR, the same one the booking page and emails show. */
export const ticketCode = (id: string) => id.replace(/-/g, "").slice(0, 8).toUpperCase();

/** What the ticket card shows, or null when there is no ticket (not paid,
 * cancelled, or an older itin that doesn't send one). */
export function toBookingTicket(b: BookingTicketSource): BookingTicket | null {
  const code = ticketCode(b.id);
  if (b.checked_in_at) return { state: "checked-in", code };
  if (b.no_show_at) return { state: "no-show", code };
  return b.check_in_token ? { state: "ready", token: b.check_in_token, code } : null;
}
