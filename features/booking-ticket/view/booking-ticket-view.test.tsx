import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BookingTicketView } from "./booking-ticket-view";

describe("BookingTicketView", () => {
  it("shows the QR, the code and what to do", () => {
    render(<BookingTicketView ticket={{ state: "ready", token: "a.b.c", code: "AB12CD34" }} note="Show this to your host when you arrive." />);
    expect(screen.getByRole("heading", { name: "Your ticket" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ticket QR code for booking AB12CD34" })).toBeInTheDocument();
    expect(screen.getByText("AB12CD34")).toBeInTheDocument();
    expect(screen.getByText("Show this to your host when you arrive.")).toBeInTheDocument();
  });

  it("swaps the QR for a badge once checked in", () => {
    render(<BookingTicketView ticket={{ state: "checked-in", code: "AB12CD34" }} note="You're checked in." />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Checked in")).toBeInTheDocument();
  });

  it("marks a no-show", () => {
    render(<BookingTicketView ticket={{ state: "no-show", code: "AB12CD34" }} note="" />);
    expect(screen.getByText("Marked as no-show")).toBeInTheDocument();
  });

  it("renders nothing without a ticket", () => {
    const { container } = render(<BookingTicketView ticket={null} note="" />);
    expect(container).toBeEmptyDOMElement();
  });
});
