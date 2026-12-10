import { describe, expect, it, vi } from "vitest";

import { renderHookWithProviders } from "@/test/utils/render";

import { useBookingMessagesViewModel } from "./use-booking-messages-view-model";

const socket = vi.hoisted(() => vi.fn());
vi.mock("../model/messages-socket", () => ({ useMessagesSocket: socket }));

describe("useBookingMessagesViewModel", () => {
  it.each([
    ["confirmed", true],
    ["completed", true],
    ["cancelled", true],
    ["pending", false],
    ["expired", false],
  ])("a %s booking shows the thread: %s", (status, show) => {
    socket.mockClear();
    const { result } = renderHookWithProviders(() => useBookingMessagesViewModel({ id: "b1", status }, "Tunde"));
    expect(result.current.show).toBe(show);
    expect(socket).toHaveBeenCalledWith(show);
  });

  it("names the host, or says your host", () => {
    const named = renderHookWithProviders(() => useBookingMessagesViewModel({ id: "b1", status: "confirmed" }, "Tunde"));
    expect(named.result.current.subtitle).toMatch(/^Ask Tunde anything/);
    const unnamed = renderHookWithProviders(() => useBookingMessagesViewModel(null, null));
    expect(unnamed.result.current).toMatchObject({ show: false, heading: "Messages" });
    expect(unnamed.result.current.subtitle).toMatch(/^Ask your host anything/);
  });
});
