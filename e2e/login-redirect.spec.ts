import { expect, mockApi, test } from "./fixtures";

const APPLY_LOGIN = "/login?next=%2Fbecome-a-guide%2Fapply";

test("a leftover session cookie doesn't stop a signed-out person reaching log in", async ({ page, context, baseURL }) => {
  // What an expired sign-in used to leave behind: the cookie, with nothing stored.
  await context.addCookies([{ name: "myjourny_session", value: "1", url: baseURL! }]);

  await page.goto(APPLY_LOGIN);

  await expect(page.getByPlaceholder("Enter email address")).toBeVisible();
  await expect(page).toHaveURL(/\/login\?next=%2Fbecome-a-guide%2Fapply$/);
});

test("someone already signed in is sent on to where the link was going", async ({ page }) => {
  await mockApi(page, {
    "GET /auth/me": (route) =>
      route.fulfill({ json: { id: "user-1", email: "ngozi@example.com", signup_type: "traveller", guide_status: "none" } }),
  });
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "myjourny:auth",
      JSON.stringify({
        accessToken: "e2e-access",
        refreshToken: "e2e-refresh",
        user: { id: "user-1", email: "ngozi@example.com", fullName: "Ngozi Bello", avatarUrl: null },
      }),
    );
  });

  await page.goto(APPLY_LOGIN);

  await expect(page).toHaveURL(/\/become-a-guide\/apply$/);
});
