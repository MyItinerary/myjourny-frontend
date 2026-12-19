import { describe, expect, it } from "vitest";

import { stagingHeaders } from "./staging-headers";

describe("stagingHeaders", () => {
  it("tells search engines not to index any page on staging", () => {
    const rules = stagingHeaders("staging");

    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers).toEqual([
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
    ]);
  });

  it("ignores the case and spacing of the setting", () => {
    expect(stagingHeaders(" Staging ")).toHaveLength(1);
  });

  it("sends nothing extra on production or when the setting is unset", () => {
    expect(stagingHeaders(undefined)).toEqual([]);
    expect(stagingHeaders("")).toEqual([]);
    expect(stagingHeaders("production")).toEqual([]);
  });
});
