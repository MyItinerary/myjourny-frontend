import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostNotificationItem } from "../model/host-notifications.types";
import type { HostNotificationsViewModel } from "../view-model/use-host-notifications-view-model";
import { HostNotificationsView } from "./host-notifications-view";

const item = (over: Partial<HostNotificationItem> = {}): HostNotificationItem => ({
  id: 1,
  kind: "new_booking",
  title: "You've got a booking",
  body: "Chiamaka booked Lekki market walk.",
  when: "1 hr ago",
  unread: true,
  href: "/host/dashboard/bookings",
  ...over,
});

const vm = (over: Partial<HostNotificationsViewModel & { railOpen: boolean }> = {}): HostNotificationsViewModel & { railOpen: boolean } => ({
  railOpen: true,
  open: false,
  onToggle: vi.fn(),
  onClose: vi.fn(),
  badge: "2",
  items: [],
  loading: false,
  failed: false,
  onSelect: vi.fn(),
  canMarkAll: true,
  onMarkAll: vi.fn(),
  ...over,
});

describe("HostNotificationsView", () => {
  it("shows the bell with its unread count and opens on click", async () => {
    const props = vm();
    renderWithProviders(<HostNotificationsView {...props} />);
    expect(screen.getByText("2")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(props.onToggle).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("names the count on the collapsed rail, where only the bell shows", () => {
    renderWithProviders(<HostNotificationsView {...vm({ railOpen: false })} />);
    expect(screen.getByRole("button", { name: "Notifications, 2 unread" })).toBeInTheDocument();
  });

  it("lists notices; picking one or marking all goes to the view-model", async () => {
    const props = vm({ open: true, items: [item(), item({ id: 2, kind: "payout_failed", title: "Your payout didn't go through", unread: false })] });
    renderWithProviders(<HostNotificationsView {...props} />);

    const dialog = screen.getByRole("dialog", { name: "Notifications" });
    expect(dialog).toHaveTextContent("Chiamaka booked Lekki market walk.");
    expect(screen.getAllByText("Unread")).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: /You've got a booking/ }));
    expect(props.onSelect).toHaveBeenCalledWith(props.items[0]);
    await userEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(props.onMarkAll).toHaveBeenCalled();
  });

  it("closes on Escape or a click outside", async () => {
    const props = vm({ open: true, items: [item()] });
    renderWithProviders(
      <div>
        <p>Outside</p>
        <HostNotificationsView {...props} />
      </div>,
    );
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByText("Outside"));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("has a word for loading, failing and nothing yet", () => {
    const { rerender } = renderWithProviders(<HostNotificationsView {...vm({ open: true, loading: true })} />);
    expect(screen.getByRole("list", { name: "Loading notifications" })).toBeInTheDocument();
    rerender(<HostNotificationsView {...vm({ open: true, failed: true })} />);
    expect(screen.getByText(/couldn't load your notifications/)).toBeInTheDocument();
    rerender(<HostNotificationsView {...vm({ open: true, canMarkAll: false })} />);
    expect(screen.getByText(/Nothing yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark all as read" })).toBeDisabled();
  });
});
