import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostNotificationsViewModel } from "./use-host-notifications-view-model";

const nav = vi.hoisted(() => ({ preview: null as string | null, push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.preview ? `preview=${nav.preview}` : ""),
}));
const toasts = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));

const NOTICE = {
  id: 7,
  title: "You've got a booking",
  body: "Chiamaka booked Lekki market walk.",
  read_at: null,
  created_at: new Date().toISOString(),
  meta_info: { kind: "new_booking", link: "/host/dashboard/bookings?booking=b1" },
};

beforeEach(() => {
  window.localStorage.clear();
  nav.preview = null;
  nav.push.mockClear();
  toasts.error.mockClear();
  server.use(
    http.get(apiUrl("/notifications/unread-count"), () => HttpResponse.json({ unread: 2 })),
    http.get(apiUrl("/notifications/"), () => HttpResponse.json([NOTICE])),
  );
});

describe("useHostNotificationsViewModel", () => {
  it("shows the unread count and loads the list when opened", async () => {
    const { result } = renderHookWithProviders(() => useHostNotificationsViewModel());
    await waitFor(() => expect(result.current.badge).toBe("2"));
    expect(result.current.items).toEqual([]);

    act(() => result.current.onToggle());
    expect(result.current.open).toBe(true);
    await waitFor(() => expect(result.current.items[0]?.title).toBe("You've got a booking"));
    expect(result.current.canMarkAll).toBe(true);
  });

  it("opens the page a notice is about and marks it read", async () => {
    let marked = false;
    server.use(http.patch(apiUrl("/notifications/7/read"), () => ((marked = true), HttpResponse.json(NOTICE))));
    const { result } = renderHookWithProviders(() => useHostNotificationsViewModel());
    act(() => result.current.onToggle());
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    act(() => result.current.onSelect(result.current.items[0]!));

    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/bookings?booking=b1");
    expect(result.current.open).toBe(false);
    await waitFor(() => expect(marked).toBe(true));
  });

  it("says so when marking all as read fails", async () => {
    server.use(http.patch(apiUrl("/notifications/read-all"), () => new HttpResponse(null, { status: 500 })));
    const { result } = renderHookWithProviders(() => useHostNotificationsViewModel());
    await waitFor(() => expect(result.current.badge).toBe("2"));
    act(() => result.current.onMarkAll());
    await waitFor(() => expect(toasts.error).toHaveBeenCalledWith("Couldn't mark them as read. Try again."));
  });

  it("uses the design's sample notices for ?preview=full, read locally", () => {
    nav.preview = "full";
    const { result } = renderHookWithProviders(() => useHostNotificationsViewModel());
    expect(result.current.badge).toBe("2");
    expect(result.current.loading).toBe(false);

    act(() => result.current.onSelect(result.current.items[0]!));
    expect(result.current.badge).toBe("1");

    act(() => result.current.onMarkAll());
    expect(result.current.badge).toBeNull();
    expect(result.current.canMarkAll).toBe(false);
  });
});
