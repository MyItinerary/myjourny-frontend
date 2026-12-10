import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useMessageThreadViewModel } from "./use-message-thread-view-model";

const toasts = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));

const thread = (over = {}) => ({
  booking_id: "b1",
  experience_title: "Lekki market walk",
  session_at: null,
  booking_status: "confirmed",
  other_name: "Tunde Bakare",
  other_avatar_url: null,
  last_text: "Hi",
  last_at: new Date().toISOString(),
  last_from_me: false,
  unread: 0,
  can_send: true,
  ...over,
});
const MESSAGE = { id: 1, booking_id: "b1", text: "Hi Chiamaka!", sent_at: new Date().toISOString(), read_at: null, from_me: false, is_system: false };

function serve(over = {}) {
  server.use(http.get(apiUrl("/bookings/b1/messages"), () => HttpResponse.json({ thread: thread(over), items: [MESSAGE], has_more: false })));
}

beforeEach(() => toasts.error.mockClear());

describe("useMessageThreadViewModel", () => {
  it("shows the thread by day", async () => {
    serve();
    const { result } = renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.days).toHaveLength(1));
    expect(result.current.days[0]).toMatchObject({ label: "Today", messages: [{ text: "Hi Chiamaka!", mine: false }] });
    expect(result.current).toMatchObject({ empty: false, canSend: true, closedNote: null, hasOlder: false });
  });

  it("marks their messages read while it's open", async () => {
    serve({ unread: 2 });
    let read = 0;
    server.use(http.post(apiUrl("/bookings/b1/messages/read"), () => ((read += 1), HttpResponse.json({ read: 2 }))));
    renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    await waitFor(() => expect(read).toBe(1));
  });

  it("marks a second message read when it arrives while the thread is open", async () => {
    let items = [MESSAGE];
    server.use(http.get(apiUrl("/bookings/b1/messages"), () => HttpResponse.json({ thread: thread({ unread: 1 }), items, has_more: false })));
    let read = 0;
    server.use(http.post(apiUrl("/bookings/b1/messages/read"), () => ((read += 1), HttpResponse.json({ read: 1 }))));
    const { queryClient } = renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    await waitFor(() => expect(read).toBe(1));

    items = [MESSAGE, { ...MESSAGE, id: 2, text: "See you at 9" }];
    await act(() => queryClient.invalidateQueries({ queryKey: ["messages", "thread", "b1"] }));
    await waitFor(() => expect(read).toBe(2));
  });

  it("sends the trimmed draft and clears it", async () => {
    serve();
    let sent: unknown = null;
    server.use(
      http.post(apiUrl("/bookings/b1/messages"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ ...MESSAGE, id: 2, from_me: true }, { status: 201 });
      }),
    );
    const { result } = renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    await waitFor(() => expect(result.current.canSend).toBe(true));

    act(() => result.current.onDraftChange("  Is parking easy?  "));
    act(() => result.current.onSend());
    await waitFor(() => expect(result.current.draft).toBe(""));
    expect(sent).toEqual({ text: "Is parking easy?" });
  });

  it("keeps the draft and says so when sending fails", async () => {
    serve();
    server.use(http.post(apiUrl("/bookings/b1/messages"), () => new HttpResponse(null, { status: 500 })));
    const { result } = renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    await waitFor(() => expect(result.current.canSend).toBe(true));
    act(() => result.current.onDraftChange("Hello"));
    act(() => result.current.onSend());
    await waitFor(() => expect(toasts.error).toHaveBeenCalledWith("Your message didn't send. Try again."));
    expect(result.current.draft).toBe("Hello");
  });

  it("doesn't send a blank message, and caps the length", async () => {
    serve();
    let posted = false;
    server.use(http.post(apiUrl("/bookings/b1/messages"), () => ((posted = true), HttpResponse.json(MESSAGE))));
    const { result } = renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    await waitFor(() => expect(result.current.canSend).toBe(true));
    act(() => result.current.onDraftChange("   "));
    act(() => result.current.onSend());
    expect(posted).toBe(false);

    act(() => result.current.onDraftChange("x".repeat(2500)));
    expect(result.current.draft).toHaveLength(2000);
    expect(result.current.count).toBe("2,000 of 2,000 characters");
  });

  it("closes the reply box on a cancelled booking", async () => {
    serve({ can_send: false, booking_status: "cancelled" });
    const { result } = renderHookWithProviders(() => useMessageThreadViewModel("b1"));
    await waitFor(() => expect(result.current.closedNote).toBe("Messages are closed for this booking."));
  });

  it("does nothing without a booking", () => {
    const { result } = renderHookWithProviders(() => useMessageThreadViewModel(null));
    expect(result.current.loading).toBe(false);
    act(() => result.current.onDraftChange("Hello"));
    expect(result.current.draft).toBe("");
  });
});
