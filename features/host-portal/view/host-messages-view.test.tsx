import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostMessagesViewModel } from "../view-model/use-host-messages-view-model";
import { HostMessagesView } from "./host-messages-view";

const vm = (over: Partial<HostMessagesViewModel> = {}): HostMessagesViewModel => ({
  header: { title: "Messages", subtitle: "", actions: [] },
  threads: [
    { bookingId: "b1", name: "Chiamaka Obi", initials: "CO", avatarUrl: null, experience: "Lekki market walk", preview: "Is parking easy?", when: "9:00 am", unread: 1 },
  ],
  loading: false,
  failed: false,
  emptyText: "No messages yet.",
  selectedId: null,
  onSelect: vi.fn(),
  onBack: vi.fn(),
  open: null,
  thread: {
    loading: false,
    failed: false,
    days: [{ label: "Today", messages: [{ id: 1, text: "Is parking easy?", time: "9:00 am", mine: false, seen: false }] }],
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
  },
  ...over,
});

describe("HostMessagesView", () => {
  it("lists conversations and asks the host to pick one", async () => {
    const props = vm();
    renderWithProviders(<HostMessagesView vm={props} />);
    expect(screen.getByText("Pick a conversation to read it.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Chiamaka Obi/ }));
    expect(props.onSelect).toHaveBeenCalledWith("b1");
  });

  it("shows the open conversation with a way to the booking and back", async () => {
    const props = vm({
      selectedId: "b1",
      open: { name: "Chiamaka Obi", experience: "Lekki market walk", bookingHref: "/host/dashboard/bookings?booking=b1" },
    });
    renderWithProviders(<HostMessagesView vm={props} />);
    const conversation = screen.getByRole("region", { name: "Conversation with Chiamaka Obi" });
    expect(conversation).toHaveTextContent("Is parking easy?");
    expect(screen.getByRole("link", { name: "View booking" })).toHaveAttribute("href", "/host/dashboard/bookings?booking=b1");
    await userEvent.click(screen.getByRole("button", { name: "Back to conversations" }));
    expect(props.onBack).toHaveBeenCalled();
  });
});
