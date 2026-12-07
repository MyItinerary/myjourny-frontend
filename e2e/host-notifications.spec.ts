import type { Page, Route } from "@playwright/test";

import { expect, mockApi, test } from "./fixtures";

const BOOKING_ID = "66666666-6666-4666-8666-666666666666";
const NOTICES = [
  {
    id: 12,
    title: "You've got a booking",
    body: "Chiamaka booked Lagoon kayak and breakfast for 2 guests on Sat, 12 December.",
    read_at: null,
    created_at: new Date(Date.now() - 3_600_000).toISOString(),
    meta_info: { audience: "host", kind: "new_booking", link: `/host/dashboard/bookings?booking=${BOOKING_ID}` },
  },
  {
    id: 11,
    title: "₦34,000 is on its way",
    body: "Your payout for Lagoon kayak and breakfast is sent.",
    read_at: "2026-12-01T10:00:00",
    created_at: "2026-12-01T09:00:00",
    meta_info: { audience: "host", kind: "payout_sent", link: "/host/dashboard/earnings" },
  },
];

async function openDashboard(page: Page, overrides: Record<string, (route: Route) => unknown>) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "myjourny:auth",
      JSON.stringify({
        accessToken: "e2e-access",
        refreshToken: "e2e-refresh",
        user: { id: "guide-1", email: "tunde@example.com", fullName: "Tunde Bakare", avatarUrl: null },
      }),
    );
  });
  await mockApi(page, {
    "GET /auth/me": (r) =>
      r.fulfill({ json: { id: "guide-1", email: "tunde@example.com", full_name: "Tunde Bakare", signup_type: "guide", guide_status: "approved" } }),
    ...overrides,
  });
  await page.goto("/host/dashboard");
}

test.describe("host notifications", () => {
  test("a host sees a new booking in the bell and opens it", async ({ page }) => {
    let unread = 1;
    let marked = false;
    await openDashboard(page, {
      "GET /notifications/unread-count": (r) => r.fulfill({ json: { unread } }),
      "GET /notifications": (r) => r.fulfill({ json: NOTICES }),
      "PATCH /notifications/12/read": (r) => {
        marked = true;
        unread = 0;
        return r.fulfill({ json: { ...NOTICES[0], read_at: new Date().toISOString() } });
      },
    });

    const bell = page.getByRole("button", { name: /Notifications/ });
    await expect(bell).toContainText("1");
    await bell.click();

    const panel = page.getByRole("dialog", { name: "Notifications" });
    await expect(panel).toContainText("Chiamaka booked Lagoon kayak and breakfast");
    await expect(panel).toContainText("₦34,000 is on its way");

    await panel.getByRole("button", { name: /You've got a booking/ }).click();
    await expect(page).toHaveURL(new RegExp(`/host/dashboard/bookings\\?booking=${BOOKING_ID}`));
    await expect.poll(() => marked).toBe(true);
    await expect(page.getByRole("dialog", { name: "Notifications" })).toBeHidden();
  });

  test("a host marks everything as read", async ({ page }) => {
    let unread = 2;
    let readAll = "";
    await openDashboard(page, {
      "GET /notifications/unread-count": (r) => r.fulfill({ json: { unread } }),
      "GET /notifications": (r) => r.fulfill({ json: NOTICES }),
      "PATCH /notifications/read-all": (r) => {
        readAll = new URL(r.request().url()).search;
        unread = 0;
        return r.fulfill({ status: 204 });
      },
    });

    await page.getByRole("button", { name: /Notifications/ }).click();
    await page.getByRole("button", { name: "Mark all as read" }).click();

    await expect.poll(() => readAll).toBe("?channel=in_app&audience=host");
    await expect(page.getByRole("button", { name: "Mark all as read" })).toBeDisabled();
  });
});
