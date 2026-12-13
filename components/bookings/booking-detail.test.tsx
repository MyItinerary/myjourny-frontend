import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { BookingDetail } from "./booking-detail";

const booking = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock("@/components/home/home-nav", () => ({ HomeNav: () => null }));
vi.mock("@/features/footer", () => ({ Footer: () => null }));
vi.mock("@/lib/auth/session-store", () => ({ useSession: () => ({ user: { id: "u-1" } }) }));
vi.mock("@/features/experience-details", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/experience-details")>()),
  useExperienceDetail: () => ({ data: { title: "Lagos Food Walk" } }),
}));
vi.mock("@/lib/queries/bookings", () => ({
  useBooking: () => ({ data: booking.current, isLoading: false, isError: false }),
}));
const messages = vi.hoisted(() => ({ args: [] as unknown[] }));
vi.mock("@/features/booking-messages", () => ({
  useBookingMessagesViewModel: (...args: unknown[]) => ((messages.args = args), {}),
  BookingMessagesView: () => null,
}));
vi.mock("@/features/booking-cancellation", () => ({
  useBookingCancellationViewModel: () => ({}),
  BookingCancellationView: () => null,
}));

const base = {
  id: "abcdef12-0000",
  experience_id: "exp-1",
  status: "confirmed",
  payment_status: "paid",
  party_size: 2,
  currency: "NGN",
  line_items: [],
};

describe("BookingDetail session time", () => {
  it("shows the session in its own time zone", () => {
    booking.current = { ...base, requested_datetime: "2030-06-01T08:00:00", session_timezone: "Africa/Lagos" };
    renderWithProviders(<BookingDetail bookingId="b-1" />);

    expect(screen.getByText("Saturday, June 1 at 9:00 AM")).toBeInTheDocument();
  });

  it("gives the messages thread the signed-in traveller's booking", () => {
    booking.current = { ...base, requested_datetime: "2030-06-01T08:00:00" };
    renderWithProviders(<BookingDetail bookingId="b-1" />);
    expect(messages.args[0]).toBe(booking.current);
  });

  it("shows a session over several days as a date range", () => {
    booking.current = {
      ...base,
      requested_datetime: "2030-06-01T08:00:00",
      session_end_at: "2030-06-03T10:00:00",
      session_timezone: "Africa/Lagos",
    };
    renderWithProviders(<BookingDetail bookingId="b-1" />);

    expect(screen.getByText("Sat, June 1 at 9:00 AM – Mon, June 3")).toBeInTheDocument();
  });

  it("shows the ticket QR once the booking has one", () => {
    booking.current = { ...base, requested_datetime: "2030-06-01T08:00:00", check_in_token: "a.b.c" };
    renderWithProviders(<BookingDetail bookingId="b-1" />);
    expect(screen.getByRole("heading", { name: "Your ticket" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ticket QR code for booking ABCDEF12" })).toBeInTheDocument();
  });
});
