import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { allMessages, useBookingMessages, useMarkThreadRead, useMessageThreads, useSendMessage } from "./booking-messages-api";

const THREAD = {
  booking_id: "b1",
  experience_title: "Lekki market walk",
  session_at: null,
  booking_status: "confirmed",
  other_name: "Chiamaka",
  other_avatar_url: null,
  last_text: null,
  last_at: null,
  last_from_me: false,
  unread: 0,
  can_send: true,
};
const msg = (id: number) => ({ id, booking_id: "b1", text: `m${id}`, sent_at: "2026-12-04T09:00:00", read_at: null, from_me: false, is_system: false });

describe("booking messages api", () => {
  it("lists the host's threads", async () => {
    let asked = "";
    server.use(
      http.get(apiUrl("/messages/threads"), ({ request }) => {
        asked = new URL(request.url).search;
        return HttpResponse.json({ items: [THREAD], total: 1, unread: 2 });
      }),
    );
    const { result } = renderHookWithProviders(() => useMessageThreads("host", true, 1));
    await waitFor(() => expect(result.current.data?.unread).toBe(2));
    expect(asked).toBe("?role=host&limit=1");
  });

  it("loads a thread, then the page before it", async () => {
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/bookings/b1/messages"), ({ request }) => {
        const before = new URL(request.url).searchParams.get("before");
        asked.push(before ?? "latest");
        return before
          ? HttpResponse.json({ thread: THREAD, items: [msg(1)], has_more: false })
          : HttpResponse.json({ thread: THREAD, items: [msg(5), msg(6)], has_more: true });
      }),
    );
    const { result } = renderHookWithProviders(() => useBookingMessages("b1"));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(() => result.current.fetchNextPage());
    await waitFor(() => expect(allMessages(result.current.data).map((m) => m.id)).toEqual([1, 5, 6]));
    expect(asked).toEqual(["latest", "5"]);
    expect(result.current.hasNextPage).toBe(false);
  });

  it("asks for nothing without a booking", () => {
    const { result } = renderHookWithProviders(() => useBookingMessages(null));
    expect(result.current.fetchStatus).toBe("idle");
    expect(allMessages(undefined)).toEqual([]);
    // A page without items (an old API, a stub) reads as no messages, not a crash.
    expect(allMessages({ pages: [{} as never], pageParams: [null] })).toEqual([]);
  });

  it("sends a message and marks a thread read", async () => {
    const calls: unknown[] = [];
    server.use(
      http.post(apiUrl("/bookings/b1/messages"), async ({ request }) => (calls.push(await request.json()), HttpResponse.json(msg(7), { status: 201 }))),
      http.post(apiUrl("/bookings/b1/messages/read"), () => (calls.push("read"), HttpResponse.json({ read: 1 }))),
    );
    const send = renderHookWithProviders(() => useSendMessage("b1"));
    const read = renderHookWithProviders(() => useMarkThreadRead("b1"));
    await act(() => send.result.current.mutateAsync("Is parking easy?"));
    await act(() => read.result.current.mutateAsync());
    expect(calls).toEqual([{ text: "Is parking easy?" }, "read"]);
  });
});
