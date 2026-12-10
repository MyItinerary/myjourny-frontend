import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostMessagesViewModel } from "./use-host-messages-view-model";

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const THREAD = {
  booking_id: "b1",
  experience_title: "Lekki market walk",
  session_at: null,
  booking_status: "confirmed",
  other_name: "Chiamaka Obi",
  other_avatar_url: null,
  last_text: "Is parking easy?",
  last_at: "2026-12-03T10:00:00",
  last_from_me: false,
  unread: 1,
  can_send: true,
};

beforeEach(() => {
  window.localStorage.clear();
  nav.search = "";
  nav.replace.mockClear();
  server.use(
    http.get(apiUrl("/messages/threads"), () => HttpResponse.json({ items: [THREAD], total: 1, unread: 1 })),
    http.get(apiUrl("/bookings/b1/messages"), () => HttpResponse.json({ thread: THREAD, items: [], has_more: false })),
    http.post(apiUrl("/bookings/b1/messages/read"), () => HttpResponse.json({ read: 1 })),
  );
});

describe("useHostMessagesViewModel", () => {
  it("lists the host's conversations with none open", async () => {
    const { result } = renderHookWithProviders(() => useHostMessagesViewModel());
    expect(result.current.header.title).toBe("Messages");
    await waitFor(() => expect(result.current.threads).toHaveLength(1));
    expect(result.current.threads[0]).toMatchObject({ name: "Chiamaka Obi", unread: 1 });
    expect(result.current.open).toBeNull();
  });

  it("opens the conversation in ?booking= and links to the booking", async () => {
    nav.search = "booking=b1";
    const { result } = renderHookWithProviders(() => useHostMessagesViewModel());
    await waitFor(() => expect(result.current.open?.name).toBe("Chiamaka Obi"));
    expect(result.current.open).toMatchObject({
      experience: "Lekki market walk",
      bookingHref: "/host/dashboard/bookings?booking=b1",
    });
    await waitFor(() => expect(result.current.thread.canSend).toBe(true));
  });

  it("picks and closes conversations through the address", () => {
    const { result } = renderHookWithProviders(() => useHostMessagesViewModel());
    result.current.onSelect("b1");
    expect(nav.replace).toHaveBeenCalledWith("/host/dashboard/messages?booking=b1", { scroll: false });
    result.current.onBack();
    expect(nav.replace).toHaveBeenLastCalledWith("/host/dashboard/messages", { scroll: false });
  });

  it("asks itin for nothing in the design preview", () => {
    nav.search = "preview=full&booking=b1";
    const { result } = renderHookWithProviders(() => useHostMessagesViewModel());
    expect(result.current).toMatchObject({ loading: false, threads: [], open: null });
  });
});
