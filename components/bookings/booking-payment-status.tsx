"use client";

import { useEffect, useState } from "react";

import { BookingConfirmedView, useBookingConfirmation } from "@/features/checkout";
import { InterstitialScreen } from "@/components/onboarding/interstitial-screen";
import { useSession } from "@/lib/auth/session-store";
import {
  bookingPaymentState,
  PROCESSING_TIMEOUT_MS,
  type Booking,
  useBooking,
  useRetryBookingPayment,
} from "@/lib/queries/bookings";

type Props = {
  bookingId: string;
  // Which itin redirect brought the customer here; only used when the
  // booking can't be loaded (e.g. signed out).
  landedFrom: "success" | "cancel";
};

// "You're going!": the booking and its experience, with a way to view it and
// add it to a calendar.
function ConfirmedBooking({ booking }: { booking: Booking }) {
  return <BookingConfirmedView confirmation={useBookingConfirmation(booking)} />;
}

// The same page while the payment is still being confirmed: the booking, in
// words that don't promise more than we know.
function ConfirmingBooking({ booking, timedOut }: { booking: Booking; timedOut: boolean }) {
  return (
    <BookingConfirmedView
      confirmation={useBookingConfirmation(booking)}
      confirmed={false}
      heading={timedOut ? "Your payment is still processing" : "Confirming your payment…"}
      body={
        timedOut
          ? "We'll email you as soon as it's confirmed. There's no need to pay again."
          : "This usually takes a few seconds. Please don't close this page or pay again."
      }
    />
  );
}

// Shown after checkout. itin's redirect only says where the customer came
// back from; the booking's payment_status (set by the provider's webhook) is
// what decides whether it's confirmed. Polls while the payment is processing.
export function BookingPaymentStatus({ bookingId, landedFrom }: Props) {
  const { hydrated } = useSession();
  const [pollUntil] = useState(() => Date.now() + PROCESSING_TIMEOUT_MS);
  const [timedOut, setTimedOut] = useState(false);
  const { data: booking, isLoading } = useBooking(bookingId, { pollUntil });
  const retry = useRetryBookingPayment();

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), PROCESSING_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!hydrated || (isLoading && !booking)) {
    return (
      <InterstitialScreen
        heading="Checking your payment…"
        subtitle="This only takes a moment."
        primaryLabel="Back to home"
        primaryHref="/"
        illustration={null}
      />
    );
  }

  if (booking) {
    switch (bookingPaymentState(booking)) {
      case "confirmed":
        return <ConfirmedBooking booking={booking} />;
      case "cancelled":
        return (
          <InterstitialScreen
            heading="Booking cancelled"
            subtitle="This booking was cancelled. Any refund agreed with our support team is on its way."
            primaryLabel="View booking"
            primaryHref={`/bookings/${booking.id}`}
            secondaryLabel="Back to home"
            secondaryHref="/"
            illustration={null}
          />
        );
      case "processing":
        return <ConfirmingBooking booking={booking} timedOut={timedOut} />;
      case "not_paid":
        return (
          <InterstitialScreen
            heading="Payment not completed"
            subtitle="No charge was made. Your booking details are saved — you can try paying again."
            primaryLabel={retry.isPending ? "Opening checkout…" : "Try payment again"}
            primaryOnClick={() => retry.mutate(booking.id)}
            primaryDisabled={retry.isPending}
            secondaryLabel="Back to home"
            secondaryHref="/"
            illustration={null}
          />
        );
      case "under_review":
        return (
          <InterstitialScreen
            heading="We're sorting this out"
            subtitle="Your payment came through, but this date filled up before it was confirmed. Our support team will refund you and email you shortly."
            primaryLabel="Back to home"
            primaryHref="/"
            illustration={null}
          />
        );
      case "refunded":
        return (
          <InterstitialScreen
            heading="Booking refunded"
            subtitle="This booking has been refunded. The money should reach your account within a few working days."
            primaryLabel="Back to home"
            primaryHref="/"
            illustration={null}
          />
        );
    }
  }

  return landedFrom === "success" ? (
    // The booking couldn't be read (not signed in at this address, say), but the provider only sends
    // people to the success return after they've paid: the "You're going!" page (Figma 2188:4888),
    // words only, with View booking (which asks them to sign in) and a way home.
    <BookingConfirmedView confirmation={null} bookingHref={`/bookings/${bookingId}`} />
  ) : (
    <InterstitialScreen
      heading="Payment not completed"
      subtitle="No charge was made. Sign in and open your booking to try paying again."
      primaryLabel="Back to home"
      primaryHref="/"
      illustration={null}
    />
  );
}
