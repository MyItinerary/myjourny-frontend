import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { MessageThreadViewModel } from "../view-model/use-message-thread-view-model";
import { MessageThreadView } from "./message-thread-view";

const vm = (over: Partial<MessageThreadViewModel> = {}): MessageThreadViewModel => ({
  loading: false,
  failed: false,
  days: [
    {
      label: "Today",
      messages: [
        { id: 1, text: "Is parking easy?", time: "9:00 am", mine: false, seen: false },
        { id: 2, text: "Yes, by the gate.", time: "9:05 am", mine: true, seen: true },
      ],
    },
  ],
  empty: false,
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
  ...over,
});

describe("MessageThreadView", () => {
  it("shows the messages by day, whose they are, and Seen", () => {
    renderWithProviders(<MessageThreadView {...vm()} />);
    const today = screen.getByRole("region", { name: "Today" });
    expect(today).toHaveTextContent("Them: Is parking easy?");
    expect(today).toHaveTextContent("You: Yes, by the gate.");
    expect(today).toHaveTextContent("9:05 am · Seen");
  });

  it("types into the draft; Enter sends, Shift+Enter doesn't", async () => {
    const props = vm({ draft: "Hello" });
    renderWithProviders(<MessageThreadView {...props} />);
    const box = screen.getByLabelText("Message");
    await userEvent.type(box, "!");
    expect(props.onDraftChange).toHaveBeenCalledWith("Hello!");
    await userEvent.type(box, "{Shift>}{Enter}{/Shift}");
    expect(props.onSend).not.toHaveBeenCalled();
    await userEvent.type(box, "{Enter}");
    expect(props.onSend).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(props.onSend).toHaveBeenCalledTimes(2);
  });

  it("can't send an empty draft", () => {
    renderWithProviders(<MessageThreadView {...vm()} />);
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("loads earlier messages on request and shows the character count", async () => {
    const props = vm({ hasOlder: true, draft: "x", count: "1,900 of 2,000 characters" });
    renderWithProviders(<MessageThreadView {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Show earlier messages" }));
    expect(props.onLoadOlder).toHaveBeenCalled();
    expect(screen.getByText("1,900 of 2,000 characters")).toBeInTheDocument();
  });

  it("says why a closed thread can't be written", () => {
    renderWithProviders(<MessageThreadView {...vm({ closedNote: "Messages are closed for this booking." })} />);
    expect(screen.getByText("Messages are closed for this booking.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Message")).not.toBeInTheDocument();
  });

  it("has a word for loading, failing and nothing yet", () => {
    const { rerender } = renderWithProviders(<MessageThreadView {...vm({ loading: true })} />);
    expect(screen.getByLabelText("Loading messages")).toBeInTheDocument();
    rerender(<MessageThreadView {...vm({ failed: true })} />);
    expect(screen.getByText(/couldn't load these messages/)).toBeInTheDocument();
    rerender(<MessageThreadView {...vm({ empty: true, days: [] })} emptyText="Say hello to Tunde." />);
    expect(screen.getByText("Say hello to Tunde.")).toBeInTheDocument();
  });
});
