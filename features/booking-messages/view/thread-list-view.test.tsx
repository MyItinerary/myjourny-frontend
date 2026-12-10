import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { ThreadItem } from "../model/booking-messages.types";
import { ThreadListView, type ThreadListViewProps } from "./thread-list-view";

const thread = (over: Partial<ThreadItem> = {}): ThreadItem => ({
  bookingId: "b1",
  name: "Chiamaka Obi",
  initials: "CO",
  avatarUrl: null,
  experience: "Lekki market walk",
  preview: "Is parking easy?",
  when: "9:00 am",
  unread: 2,
  ...over,
});

const props = (over: Partial<ThreadListViewProps> = {}): ThreadListViewProps => ({
  threads: [thread(), thread({ bookingId: "b2", name: "Emeka Eze", initials: "EE", unread: 0, preview: "You: Thanks!" })],
  selectedId: "b2",
  onSelect: vi.fn(),
  loading: false,
  failed: false,
  emptyText: "No messages yet.",
  ...over,
});

describe("ThreadListView", () => {
  it("lists conversations with unread counts and marks the open one", async () => {
    const p = props();
    renderWithProviders(<ThreadListView {...p} />);
    expect(screen.getByLabelText("2 unread")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Emeka Eze/ })).toHaveAttribute("aria-current", "true");
    await userEvent.click(screen.getByRole("button", { name: /Chiamaka Obi/ }));
    expect(p.onSelect).toHaveBeenCalledWith("b1");
  });

  it("has a word for loading, failing and nothing yet", () => {
    const { rerender } = renderWithProviders(<ThreadListView {...props({ loading: true })} />);
    expect(screen.getByRole("list", { name: "Loading conversations" })).toBeInTheDocument();
    rerender(<ThreadListView {...props({ failed: true })} />);
    expect(screen.getByText(/couldn't load your messages/)).toBeInTheDocument();
    rerender(<ThreadListView {...props({ threads: [] })} />);
    expect(screen.getByText("No messages yet.")).toBeInTheDocument();
  });
});
