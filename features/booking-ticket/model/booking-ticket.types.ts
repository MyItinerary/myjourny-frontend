/** The parts of a booking the ticket needs (itin's TravellerBookingOut). */
export type BookingTicketSource = {
  id: string;
  /** Signed token the QR holds; only sent to the traveller, once confirmed and paid. */
  check_in_token?: string | null;
  checked_in_at?: string | null;
  no_show_at?: string | null;
};

export type BookingTicket =
  | { state: "ready"; token: string; code: string }
  | { state: "checked-in"; code: string }
  | { state: "no-show"; code: string };
