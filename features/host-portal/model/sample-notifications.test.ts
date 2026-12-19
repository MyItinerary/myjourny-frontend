import { describe, expect, it } from "vitest";

import { sampleNotifications } from "./sample-notifications";

describe("sampleNotifications", () => {
  it("are newest first, some unread, each opening a host page", () => {
    const notices = sampleNotifications(new Date("2026-12-04T12:00:00Z"));
    const dates = notices.map((n) => n.created_at);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(notices.some((n) => !n.read_at)).toBe(true);
    expect(notices.some((n) => n.read_at)).toBe(true);
    expect(notices.every((n) => n.meta_info?.link?.startsWith("/host/dashboard/"))).toBe(true);
  });
});
