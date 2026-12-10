import { renderHook } from "@testing-library/react";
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
});
