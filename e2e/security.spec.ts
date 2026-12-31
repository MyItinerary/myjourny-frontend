import { expect, mockApi, test } from "./fixtures";

test.describe("security", () => {
  test("every page is sent with headers that stop framing and sniffing", async ({ page }) => {
    await mockApi(page);
    const response = await page.goto("/login");
    const headers = response!.headers();

    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
  });

  test("a login link can't send you to another site afterwards", async ({ page }) => {
    await mockApi(page, {
      "POST /auth/login": (r) => r.fulfill({ json: { access_token: "login-access", refresh_token: "login-refresh" } }),
      "GET /auth/me": (r) =>
        r.fulfill({ json: { id: "user-1", email: "amara@example.com", full_name: null, avatar_url: null } }),
    });
    const offsite: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (request.isNavigationRequest() && url.hostname === "evil.example") offsite.push(url.href);
    });
    await page.route("**://evil.example/**", (route) => route.abort());

    await page.goto("/login?next=" + encodeURIComponent("/\\evil.example"));
    await page.getByPlaceholder("Enter email address").fill("amara@example.com");
    await page.getByPlaceholder("Enter password").fill("Correct-horse-1");
    await page.getByRole("button", { name: "Continue" }).click();

    // Signed in, it lands on our own homepage instead.
    await expect(page).not.toHaveURL(/\/login/);
    expect(new URL(page.url()).hostname).not.toBe("evil.example");
    expect(offsite).toEqual([]);
  });
});
