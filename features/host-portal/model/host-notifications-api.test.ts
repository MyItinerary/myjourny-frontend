import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import {
  useHostNotifications,
  useHostUnreadCount,
  useMarkAllHostNotificationsRead,
  useMarkHostNotificationRead,
} from "./host-notifications-api";

describe("host notifications api", () => {
  it("loads only the host's in-app notices", async () => {
    let asked = "";
    server.use(
      http.get(apiUrl("/notifications/"), ({ request }) => {
        asked = new URL(request.url).search;
        return HttpResponse.json([{ id: 1, title: "Hi", body: null, read_at: null, created_at: "2026-12-04T11:00:00Z", meta_info: null }]);
      }),
    );
    const { result } = renderHookWithProviders(() => useHostNotifications(true));
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(asked).toBe("?channel=in_app&audience=host&limit=20");
  });

  it("asks for nothing until the bell is opened", () => {
    const { result } = renderHookWithProviders(() => useHostNotifications(false));
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("counts the unread ones", async () => {
    let asked = "";
    server.use(
      http.get(apiUrl("/notifications/unread-count"), ({ request }) => {
        asked = new URL(request.url).search;
        return HttpResponse.json({ unread: 4 });
      }),
    );
    const { result } = renderHookWithProviders(() => useHostUnreadCount(true));
    await waitFor(() => expect(result.current.data).toBe(4));
    expect(asked).toBe("?channel=in_app&audience=host");
  });

  it("marks one, or all of the host's, as read", async () => {
    const calls: string[] = [];
    server.use(
      http.patch(apiUrl("/notifications/7/read"), () => (calls.push("one"), HttpResponse.json({}))),
      http.patch(apiUrl("/notifications/read-all"), ({ request }) => (
        calls.push(`all${new URL(request.url).search}`), new HttpResponse(null, { status: 204 })
      )),
    );
    const one = renderHookWithProviders(() => useMarkHostNotificationRead());
    const all = renderHookWithProviders(() => useMarkAllHostNotificationsRead());
    await act(() => one.result.current.mutateAsync(7));
    await act(() => all.result.current.mutateAsync());
    expect(calls).toEqual(["one", "all?channel=in_app&audience=host"]);
  });
});
