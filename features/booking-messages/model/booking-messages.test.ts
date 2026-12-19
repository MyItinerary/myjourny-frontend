import { describe, expect, it } from "vitest";

import { charCount, groupMessages, initialsOf, MESSAGE_MAX, socketUrl, threadWhen, toThreadItem, utc } from "./booking-messages";
import type { MessageDto, ThreadDto } from "./booking-messages.types";

const NOW = new Date("2026-12-04T15:00:00Z");

const message = (id: number, sent_at: string, over: Partial<MessageDto> = {}): MessageDto => ({
  id,
  booking_id: "b1",
  text: `Message ${id}`,
  sent_at,
  read_at: null,
  from_me: false,
  is_system: false,
  ...over,
});

describe("booking messages", () => {
  it("reads itin's naive times as UTC", () => {
    expect(utc("2026-12-04T09:00:00").toISOString()).toBe("2026-12-04T09:00:00.000Z");
    expect(utc("2026-12-04T09:00:00+01:00").toISOString()).toBe("2026-12-04T08:00:00.000Z");
  });

  it("turns the API address into the socket's", () => {
    expect(socketUrl("https://api.myjourny.io")).toBe("wss://api.myjourny.io/ws/messages");
    expect(socketUrl("http://localhost:8000")).toBe("ws://localhost:8000/ws/messages");
  });

  it("says when the last message was", () => {
    expect(threadWhen(null, NOW)).toBe("");
    expect(threadWhen("2026-12-03T10:00:00", NOW)).toBe("Yesterday");
    expect(threadWhen("2026-11-20T10:00:00", NOW)).toBe("20 Nov");
    expect(threadWhen("2026-12-04T14:00:00", NOW)).toMatch(/\d{1,2}:00\s?[ap]m/i);
  });

  it("makes a thread row, marking my last message", () => {
    const thread: ThreadDto = {
      booking_id: "b1",
      experience_title: "Lekki market walk",
      session_at: null,
      booking_status: "confirmed",
      other_name: "Chiamaka Obi",
      other_avatar_url: null,
      last_text: "See you at the gate",
      last_at: "2026-12-03T10:00:00",
      last_from_me: true,
      unread: 0,
      can_send: true,
    };
    expect(toThreadItem(thread, NOW)).toEqual({
      bookingId: "b1",
      name: "Chiamaka Obi",
      initials: "CO",
      avatarUrl: null,
      experience: "Lekki market walk",
      preview: "You: See you at the gate",
      when: "Yesterday",
      unread: 0,
    });
    expect(toThreadItem({ ...thread, last_text: null }, NOW).preview).toBe("");
    expect(initialsOf("  ")).toBe("?");
  });

  it("splits a thread into days and marks the last message they've seen", () => {
    const days = groupMessages(
      [
        message(1, "2026-12-01T10:00:00", { from_me: true, read_at: "2026-12-01T11:00:00" }),
        message(2, "2026-12-03T10:00:00", { from_me: true, read_at: "2026-12-03T11:00:00" }),
        message(3, "2026-12-03T12:00:00"),
        message(4, "2026-12-04T09:00:00", { from_me: true }),
      ],
      NOW,
    );
    expect(days.map((d) => d.label)).toEqual(["Tue 1 December", "Yesterday", "Today"]);
    expect(days[1]!.messages.map((m) => [m.id, m.mine, m.seen])).toEqual([
      [2, true, true],
      [3, false, false],
    ]);
    expect(days[0]!.messages[0]!.seen).toBe(false);
  });

  it("counts characters only once a message gets long", () => {
    expect(charCount("hello")).toBeNull();
    expect(charCount("x".repeat(MESSAGE_MAX - 100))).toBe("1,900 of 2,000 characters");
  });
});
