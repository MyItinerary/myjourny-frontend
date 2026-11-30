import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { BookingPaymentStatus } from "./booking-payment-status";

const sessionState = { hydrated: true, user: { id: "u-1" } as { id: string } | null };
const bookingState = {
  data: undefined as unknown,
  isLoading: false,
  isError: false,
};
const retryMutate = vi.fn();

vi.mock("@/lib/auth/session-store", () => ({
  useSession: () => sessionState,
}));

vi.mock("@/lib/queries/bookings", async () => {
  const actual = await vi.importActual<typeof import("@/lib/queries/bookings")>("@/lib/queries/bookings");
  return {
    ...actual,
    useBooking: () => bookingState,
    useRetryBookingPayment: () => ({ mutate: retryMutate, isPending: false }),
  };
});

vi.mock("@/features/checkout", () => ({
  BookingConfirmedView: ({
    confirmation,
    heading = "You’re going!",
    body,
    confirmed = true,
    bookingHref,
  }: {
    confirmation: object | null;
    heading?: string;
    body?: string;
    confirmed?: boolean;
    bookingHref?: string;
  }) => (
    <div
      data-testid="confirmed-booking"
      data-has-booking={confirmation ? "yes" : "no"}
      data-confirmed={String(confirmed)}
      data-booking-href={bookingHref ?? ""}
    >
      <h1>{heading}</h1>
      {body && <p>{body}</p>}
    </div>
  ),
  useBookingConfirmation: () => ({}),
}));

const baseBooking = {
  id: "b-1",
  experience_id: "exp-1",
  status: "confirmed",
  payment_status: "paid",
  party_size: 1,
  currency: "NGN",
  line_items: [],
};

describe("BookingPaymentStatus", () => {
  beforeEach(() => {
    sessionState.hydrated = true;
    sessionState.user = { id: "u-1" };
    bookingState.data = undefined;
    bookingState.isLoading = false;
    bookingState.isError = false;
    retryMutate.mockClear();
  });

  it("shows checking status during hydration or initial load without a booking", () => {
    sessionState.hydrated = false;
    bookingState.isLoading = true;

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="success" />);

    expect(screen.getByText("Checking your payment…")).toBeInTheDocument();
  });

  it("renders confirmed booking screen when booking is confirmed", () => {
    bookingState.data = { ...baseBooking, status: "confirmed", payment_status: "paid" };

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="success" />);

    expect(screen.getByTestId("confirmed-booking")).toBeInTheDocument();
  });

  it("renders cancelled screen when booking was cancelled", () => {
    bookingState.data = { ...baseBooking, status: "cancelled", payment_status: "paid" };

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="success" />);

    expect(screen.getByText("Booking cancelled")).toBeInTheDocument();
  });

  it("renders confirming payment screen while the booking is pending and unpaid", () => {
    bookingState.data = { ...baseBooking, status: "pending", payment_status: "unpaid" };

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="success" />);

    expect(screen.getByText("Confirming your payment…")).toBeInTheDocument();
    // The same page as "You're going!", with the booking, but not yet confirmed.
    expect(screen.getByTestId("confirmed-booking")).toHaveAttribute("data-has-booking", "yes");
    expect(screen.getByTestId("confirmed-booking")).toHaveAttribute("data-confirmed", "false");
  });

  it("offers a retry after a declined payment releases the booking", () => {
    // itin cancels the pending, unpaid booking when the provider reports a decline.
    bookingState.data = { ...baseBooking, status: "cancelled", payment_status: "unpaid" };

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="cancel" />);

    expect(screen.getByText("Payment not completed")).toBeInTheDocument();
    expect(screen.queryByText("Confirming your payment…")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try payment again" })).toBeInTheDocument();
  });

  it("offers a retry once the unpaid hold has expired", () => {
    bookingState.data = { ...baseBooking, status: "expired", payment_status: "unpaid" };

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="success" />);

    expect(screen.getByText("Payment not completed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try payment again" })).toBeInTheDocument();
  });

  it("shows the You're going page, words only, with a way to the booking, when it couldn't be loaded after a successful payment", () => {
    bookingState.data = undefined;
    bookingState.isLoading = false;

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="success" />);

    expect(screen.getByRole("heading", { name: "You’re going!" })).toBeInTheDocument();
    expect(screen.queryByText("Thanks — we're confirming your payment")).not.toBeInTheDocument();
    const page = screen.getByTestId("confirmed-booking");
    expect(page).toHaveAttribute("data-has-booking", "no");
    expect(page).toHaveAttribute("data-confirmed", "true");
    expect(page).toHaveAttribute("data-booking-href", "/bookings/b-1");
  });

  it("renders fallback not completed note when booking could not be loaded after landing from cancel", () => {
    bookingState.data = undefined;
    bookingState.isLoading = false;

    renderWithProviders(<BookingPaymentStatus bookingId="b-1" landedFrom="cancel" />);

    expect(screen.getByText("Payment not completed")).toBeInTheDocument();
  });
});
