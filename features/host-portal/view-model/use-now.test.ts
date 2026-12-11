import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useNow } from "./use-now";

afterEach(() => vi.useRealTimers());

describe("useNow", () => {
  it("gives the time now to the minute", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 10, 9, 41, 37)));
    const { result } = renderHook(() => useNow());
    expect(result.current).toBe(Date.UTC(2026, 11, 10, 9, 41));
  });

  it("moves on while the page stays open, and stops its timer afterwards", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 10, 9, 59, 50)));
    const { result, unmount } = renderHook(() => useNow());
    act(() => vi.advanceTimersByTime(30_000));
    expect(result.current).toBe(Date.UTC(2026, 11, 10, 10, 0));
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
