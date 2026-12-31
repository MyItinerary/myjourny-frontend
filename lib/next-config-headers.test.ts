import { afterEach, describe, expect, it, vi } from "vitest";

import nextConfig from "../next.config";

async function headerRules() {
  return nextConfig.headers!();
}

function allHeaders(rules: Awaited<ReturnType<typeof headerRules>>) {
  return rules.flatMap((rule) => rule.headers.map((h) => h.key));
}

describe("next.config headers", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sends the security headers on every page", async () => {
    const keys = allHeaders(await headerRules());
    expect(keys).toEqual(
      expect.arrayContaining([
        "X-Frame-Options",
        "Content-Security-Policy",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "Strict-Transport-Security",
        "Permissions-Policy",
      ]),
    );
    expect(keys).not.toContain("X-Robots-Tag");
  });

  it("keeps the staging noindex header alongside them", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "staging");
    const keys = allHeaders(await headerRules());
    expect(keys).toContain("X-Robots-Tag");
    expect(keys).toContain("X-Frame-Options");
  });

  it("does not restrict the payment permission, which checkout may need", async () => {
    const policy = (await headerRules())
      .flatMap((rule) => rule.headers)
      .find((h) => h.key === "Permissions-Policy");
    expect(policy?.value).not.toContain("payment");
  });
});
