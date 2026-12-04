import { describe, expect, it } from "vitest";

import { noticeAgo, safeHostLink, toNotificationItem, unreadLabel } from "./host-notifications";

const NOW = new Date("2026-12-04T12:00:00Z");

describe("noticeAgo", () => {
  it("is precise for the last day, then talks in days", () => {
    expect(noticeAgo("2026-12-04T11:59:40Z", NOW)).toBe("just now");
    expect(noticeAgo("2026-12-04T11:55:00Z", NOW)).toBe("5 min ago");
    expect(noticeAgo("2026-12-04T09:00:00Z", NOW)).toBe("3 hr ago");
    expect(noticeAgo("2026-12-02T12:00:00Z", NOW)).toBe("2 days ago");
  });
});

describe("safeHostLink", () => {
  it("follows host dashboard paths only", () => {
    expect(safeHostLink("/host/dashboard/bookings?booking=b1")).toBe("/host/dashboard/bookings?booking=b1");
    expect(safeHostLink("/host/dashboard")).toBe("/host/dashboard");
    expect(safeHostLink("https://evil.example.com")).toBe("/host/dashboard");
    expect(safeHostLink("/host/dashboardx")).toBe("/host/dashboard");
    expect(safeHostLink("/bookings/b1")).toBe("/host/dashboard");
    expect(safeHostLink(undefined)).toBe("/host/dashboard");
  });
});

describe("toNotificationItem", () => {
  it("turns itin's notice into a row in the bell", () => {
    expect(
      toNotificationItem(
        {
          id: 7,
          title: "You've got a booking",
          body: "Chiamaka booked Lekki market walk.",
          read_at: null,
          created_at: "2026-12-04T11:00:00Z",
          meta_info: { kind: "new_booking", link: "/host/dashboard/bookings?booking=b1" },
        },
        NOW,
      ),
    ).toEqual({
      id: 7,
      kind: "new_booking",
      title: "You've got a booking",
      body: "Chiamaka booked Lekki market walk.",
      when: "1 hr ago",
      unread: true,
      href: "/host/dashboard/bookings?booking=b1",
    });
  });

  it("copes with a notice it doesn't know", () => {
    const item = toNotificationItem(
      { id: 1, title: "Hello", body: null, read_at: "2026-12-04T11:00:00Z", created_at: "2026-12-04T11:00:00Z", meta_info: null },
      NOW,
    );
    expect(item).toMatchObject({ kind: null, body: "", unread: false, href: "/host/dashboard" });
  });
});

describe("unreadLabel", () => {
  it("caps the count and hides zero", () => {
    expect(unreadLabel(0)).toBeNull();
    expect(unreadLabel(3)).toBe("3");
    expect(unreadLabel(12)).toBe("9+");
  });
});
