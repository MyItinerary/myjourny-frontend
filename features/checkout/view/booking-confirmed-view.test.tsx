import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { BookingConfirmation } from "../model/booking-confirmation.types";
import { BookingConfirmedView } from "./booking-confirmed-view";

const confirmation: BookingConfirmation = {
  title: "Kayaking",
  imageUrl: "/kayak.jpg",
  dateLabel: "July 16th, 2026",
  guestsLabel: "1 guest",
  totalLabel: "₦10,000.00",
  totalHeadline: "₦10,000.00 total",
  viewHref: "/bookings/b-1",
  calendarHref: "https://calendar.google.com/calendar/render?action=TEMPLATE",
};

describe("BookingConfirmedView", () => {
  it("tells them they're going, with links to the booking and their calendar", () => {
    renderWithProviders(<BookingConfirmedView confirmation={confirmation} />);

    expect(screen.getByRole("heading", { name: "You’re going!" })).toBeInTheDocument();
    expect(screen.getByText("View booking").closest("a")).toHaveAttribute("href", "/bookings/b-1");
    expect(screen.getByText("Add to calendar").closest("a")).toHaveAttribute("href", confirmation.calendarHref);
    expect(screen.getAllByText("Kayaking").length).toBeGreaterThan(0);
    expect(screen.getAllByText("₦10,000.00 total").length).toBeGreaterThan(0);
  });

  it("shows the check illustration above the heading once confirmed, and not while confirming", () => {
    const check = (c: HTMLElement) => [...c.querySelectorAll("img")].find((img) => decodeURIComponent(img.src).includes("booking-confirmed.png"));
    const { container, rerender } = renderWithProviders(<BookingConfirmedView confirmation={confirmation} />);
    expect(check(container)).toBeDefined();

    rerender(<BookingConfirmedView confirmation={confirmation} confirmed={false} heading="Confirming…" />);
    expect(check(container)).toBeUndefined();
  });

  it("leaves out the calendar and total when unknown", () => {
    renderWithProviders(
      <BookingConfirmedView confirmation={{ ...confirmation, calendarHref: null, totalLabel: null, totalHeadline: null, imageUrl: null }} />,
    );
    expect(screen.queryByText("Add to calendar")).not.toBeInTheDocument();
    expect(screen.queryByText(/total/)).not.toBeInTheDocument();
  });

  it("labels the price in the phone bar as the total, like the design", () => {
    renderWithProviders(<BookingConfirmedView confirmation={confirmation} />);
    const bar = screen.getByRole("button", { name: "Show booking" }).parentElement!;
    expect(bar).toHaveTextContent("₦10,000.00total");
    expect(screen.getByRole("heading", { name: "You’re going!" })).toHaveClass("text-[32px]");
  });

  it("opens the booking bar on a phone", async () => {
    const { user } = renderWithProviders(<BookingConfirmedView confirmation={confirmation} />);
    const before = screen.getAllByText("Kayaking").length;

    await user.click(screen.getByRole("button", { name: "Show booking" }));
    expect(screen.getAllByText("Kayaking").length).toBeGreaterThan(before);

    await user.click(screen.getByRole("button", { name: "Hide booking" }));
    expect(screen.getAllByText("Kayaking").length).toBe(before);
  });

  it("keeps the same page while the payment is being confirmed: the booking, its own words, no calendar yet", () => {
    renderWithProviders(
      <BookingConfirmedView
        confirmation={confirmation}
        confirmed={false}
        heading="Confirming your payment…"
        body="This usually takes a few seconds."
      />,
    );

    expect(screen.getByRole("heading", { name: "Confirming your payment…" })).toBeInTheDocument();
    expect(screen.getByText("This usually takes a few seconds.")).toBeInTheDocument();
    expect(screen.getAllByText("Kayaking").length).toBeGreaterThan(0);
    expect(screen.getByText("View booking").closest("a")).toHaveAttribute("href", "/bookings/b-1");
    expect(screen.getByText("Back to home").closest("a")).toHaveAttribute("href", "/");
    expect(screen.queryByText("Add to calendar")).not.toBeInTheDocument();
  });

  it("with no booking loaded but a booking link, says they're going and offers View booking and home", () => {
    const { container } = renderWithProviders(<BookingConfirmedView confirmation={null} bookingHref="/bookings/b-1" />);

    expect(screen.getByRole("heading", { name: "You’re going!" })).toBeInTheDocument();
    expect(screen.getByText("View booking").closest("a")).toHaveAttribute("href", "/bookings/b-1");
    expect(screen.getByText("Back to home").closest("a")).toHaveAttribute("href", "/");
    expect([...container.querySelectorAll("img")].some((img) => decodeURIComponent(img.src).includes("booking-confirmed.png"))).toBe(true);
  });

  it("shows just the words and a way home when the booking can't be loaded", () => {
    renderWithProviders(
      <BookingConfirmedView confirmation={null} confirmed={false} heading="Thanks — we're confirming your payment" body="We'll email you." />,
    );

    expect(screen.getByRole("heading", { name: "Thanks — we're confirming your payment" })).toBeInTheDocument();
    expect(screen.getByText("Back to home").closest("a")).toHaveAttribute("href", "/");
    expect(screen.queryByText("View booking")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show booking" })).not.toBeInTheDocument();
  });
});
