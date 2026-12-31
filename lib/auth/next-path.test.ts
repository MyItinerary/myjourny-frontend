import { describe, expect, it } from "vitest";

import { safeNextPath } from "./next-path";

describe("safeNextPath", () => {
  it("keeps a same-site path with its query and hash", () => {
    expect(safeNextPath("/experiences/exp-1")).toBe("/experiences/exp-1");
    expect(safeNextPath("/bookings/b1?tab=pay#top")).toBe("/bookings/b1?tab=pay#top");
  });

  it("falls back to the homepage when there is no destination", () => {
    expect(safeNextPath(null)).toBe("/");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
  });

  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "/\\/evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "javascript:alert(1)",
    "evil.com",
  ])("never leaves the site for %j", (next) => {
    expect(safeNextPath(next)).toBe("/");
  });
});
