import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { BookingMessagesViewModel } from "../view-model/use-booking-messages-view-model";
import { BookingMessagesView } from "./booking-messages-view";

const vm = (show: boolean): BookingMessagesViewModel => ({
  show,
  heading: "Messages",
  subtitle: "Ask Tunde anything about the day.",
  thread: {
    loading: false,
    failed: false,
    days: [],
    empty: true,
    hasOlder: false,
    loadingOlder: false,
    onLoadOlder: vi.fn(),
    draft: "",
    onDraftChange: vi.fn(),
    count: null,
    maxLength: 2000,
    canSend: true,
    closedNote: null,
    sending: false,
    onSend: vi.fn(),
  },
});

describe("BookingMessagesView", () => {
  it("shows the thread with the host, anchored for links to #messages", () => {
    const { container } = renderWithProviders(<BookingMessagesView {...vm(true)} />);
    expect(screen.getByRole("heading", { name: "Messages" })).toBeInTheDocument();
    expect(screen.getByText("Ask Tunde anything about the day.")).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toBeInTheDocument();
    expect(container.querySelector("#messages")).not.toBeNull();
  });

  it("draws nothing when the booking has no thread", () => {
    const { container } = renderWithProviders(<BookingMessagesView {...vm(false)} />);
    expect(container).toBeEmptyDOMElement();
  });
});
