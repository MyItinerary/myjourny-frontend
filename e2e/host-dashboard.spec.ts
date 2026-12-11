import type { Page, Route } from "@playwright/test";

import { expect, mockApi, test } from "./fixtures";

type Handlers = Record<string, (route: Route) => unknown>;

const KAYAK = {
  id: "11111111-1111-4111-8111-111111111111",
  status: "ACTIVE",
  title: "Lagoon kayak and breakfast",
  city: "Lagos",
  duration_minutes: 180,
  interest_tags: ["nature-outdoors"],
  schedule_type: "recurring",
  recurrence_days: ["sat"],
  start_times: ["07:30:00"],
  price_from: 15000,
  rating: 4.8,
  cover_image_url: null,
  missing_for_publish: [],
};
const MARKET = {
  id: "22222222-2222-4222-8222-222222222222",
  status: "INACTIVE",
  review_note: "Use a photo from the walk, not a stock image.",
  title: "Balogun market morning",
  city: "Lagos",
  duration_minutes: 120,
  interest_tags: ["street-life"],
  price_from: 9000,
  cover_image_url: null,
  missing_for_publish: [],
};
const POTTERY = {
  id: "33333333-3333-4333-8333-333333333333",
  status: "INACTIVE",
  title: "Pottery in Ikoyi",
  city: "Lagos",
  interest_tags: [],
  price_from: null,
  cover_image_url: null,
  missing_for_publish: ["pin", "photo"],
};

async function signIn(page: Page) {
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
}

const me = (signup_type: string, guide_status: string) => (route: Route) =>
  route.fulfill({ json: { id: "guide-1", email: "tunde@example.com", full_name: "Tunde Bakare", signup_type, guide_status } });

async function openAsGuide(page: Page, path: string, overrides: Handlers = {}) {
  await signIn(page);
  await mockApi(page, {
    "GET /auth/me": me("guide", "approved"),
    "GET /categories": (r) =>
      r.fulfill({
        json: [
          { id: 1, parent_id: null, slug: "nature-outdoors", text: "Nature & outdoors", category_type: "interest", is_active: true, children: [] },
          { id: 2, parent_id: null, slug: "street-life", text: "Street life", category_type: "interest", is_active: true, children: [] },
        ],
      }),
    "GET /guide/experiences": (r) => r.fulfill({ json: [KAYAK, MARKET, POTTERY] }),
    ...overrides,
  });
  await page.goto(path);
}

test.describe("host dashboard access", () => {
  test("sends a signed-out visitor to log in, and back afterwards", async ({ page }) => {
    await page.goto("/host/dashboard/listings");
    await expect(page).toHaveURL(/\/login\?next=%2Fhost%2Fdashboard%2Flistings$/);
  });

  test("sends a traveller to become a guide", async ({ page }) => {
    await signIn(page);
    await mockApi(page, { "GET /auth/me": me("traveller", "none") });
    await page.goto("/host/dashboard");
    await expect(page).toHaveURL(/\/become-a-guide$/);
  });

  test("lets in a traveller who added hosting, with a way back to travelling", async ({ page }) => {
    await signIn(page);
    await mockApi(page, { "GET /auth/me": me("both", "approved") });
    await page.goto("/host/dashboard");
    await expect(page).toHaveURL(/\/host\/dashboard$/);
    await expect(page.getByRole("link", { name: "Switch to guest" })).toHaveAttribute("href", "/");
  });

  test("lets a guide in review look around, and tells them they're in review", async ({ page }) => {
    await signIn(page);
    await mockApi(page, { "GET /auth/me": me("guide", "pending") });
    await page.goto("/host/dashboard/listings");
    await expect(page.getByRole("heading", { name: "Nothing here yet" })).toBeVisible();
    await expect(page.getByText("Your guide application is in review")).toBeVisible();

    await page.goto("/host/dashboard/profile");
    await expect(page.getByText("In review", { exact: true })).toBeVisible();
  });
});

test.describe("a guide's experiences", () => {
  test("shows each experience's real status, price and what needs fixing", async ({ page }) => {
    await openAsGuide(page, "/host/dashboard/listings");

    const table = page.getByRole("table", { name: "Your experiences" });
    await expect(table.getByText("Lagoon kayak and breakfast")).toBeVisible();
    await expect(table.getByText("₦15,000")).toBeVisible();
    await expect(table.getByText("Nature & outdoors")).toBeVisible();
    await expect(table.getByText("Sat at 07:30")).toBeVisible();
    await expect(table.getByText("Taken down: Use a photo from the walk, not a stock image.")).toBeVisible();
    await expect(table.getByText("Still needs a map pin and a photo")).toBeVisible();
    await expect(page.getByText("3 experiences · 1 live · 0 in review")).toBeVisible();
  });

  test("deletes an experience nobody has booked", async ({ page }) => {
    let deleted = "";
    let listed = 0;
    await openAsGuide(page, "/host/dashboard/listings", {
      "GET /guide/experiences": (r) => {
        listed += 1;
        return r.fulfill({ json: deleted ? [KAYAK, MARKET] : [KAYAK, MARKET, POTTERY] });
      },
      [`DELETE /experiences/${POTTERY.id}`]: (r) => {
        deleted = POTTERY.id;
        return r.fulfill({ status: 204 });
      },
    });

    await page.getByRole("button", { name: "Actions for Pottery in Ikoyi" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("button", { name: "Delete and lose the reviews" }).click();

    await expect(page.getByText("Pottery in Ikoyi is deleted")).toBeVisible();
    await expect(page.getByRole("table", { name: "Your experiences" }).getByText("Pottery in Ikoyi")).toHaveCount(0);
    expect(deleted).toBe(POTTERY.id);
    expect(listed).toBeGreaterThan(1);
  });

  test("says why a booked experience can't be deleted", async ({ page }) => {
    await openAsGuide(page, "/host/dashboard/listings", {
      [`DELETE /experiences/${KAYAK.id}`]: (r) =>
        r.fulfill({ status: 409, json: { detail: "This experience has bookings, so it can't be deleted." } }),
    });

    await page.getByRole("button", { name: "Actions for Lagoon kayak and breakfast" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("button", { name: "Delete and lose the reviews" }).click();

    await expect(page.getByText("This experience has bookings, so it can't be deleted.")).toBeVisible();
  });

  test("opens an experience we took down, with our note", async ({ page }) => {
    await openAsGuide(page, `/host/dashboard/listings/${MARKET.id}`, {
      [`GET /guide/experiences/${MARKET.id}`]: (r) => r.fulfill({ json: MARKET }),
    });

    await expect(page.getByText("We took this experience down")).toBeVisible();
    await expect(page.getByText(/Use a photo from the walk, not a stock image\./)).toBeVisible();
  });

  test("pauses new bookings for a live experience", async ({ page }) => {
    let sent: unknown;
    await openAsGuide(page, "/host/dashboard/listings", {
      "GET /guide/experiences": (r) =>
        r.fulfill({ json: sent ? [{ ...KAYAK, status: "INACTIVE", paused_at: "2026-12-02T09:00:00" }, MARKET, POTTERY] : [KAYAK, MARKET, POTTERY] }),
      [`POST /guide/experiences/${KAYAK.id}/status`]: (r) => {
        sent = r.request().postDataJSON();
        return r.fulfill({ json: { ...KAYAK, status: "INACTIVE", paused_at: "2026-12-02T09:00:00" } });
      },
    });

    await page.getByRole("button", { name: "Actions for Lagoon kayak and breakfast" }).click();
    await page.getByRole("button", { name: "Pause new bookings" }).click();

    await expect(page.getByText("New bookings for Lagoon kayak and breakfast are paused")).toBeVisible();
    expect(sent).toEqual({ action: "pause" });
    const table = page.getByRole("table", { name: "Your experiences" });
    await expect(table.getByText("Paused", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Actions for Lagoon kayak and breakfast" }).click();
    await expect(page.getByRole("button", { name: "Resume bookings" })).toBeVisible();
  });

  test("says what a hidden experience needs before it can go back in search", async ({ page }) => {
    const hidden = { ...POTTERY, hidden_at: "2026-12-01T09:00:00" };
    await openAsGuide(page, "/host/dashboard/listings", {
      "GET /guide/experiences": (r) => r.fulfill({ json: [KAYAK, MARKET, hidden] }),
      [`POST /guide/experiences/${POTTERY.id}/status`]: (r) =>
        r.fulfill({ status: 422, json: { detail: { message: "Add the missing details before it goes live", missing: ["pin", "photo"] } } }),
    });

    await page.getByRole("button", { name: "Actions for Pottery in Ikoyi" }).click();
    await page.getByRole("button", { name: "Show in search" }).click();

    await expect(page.getByText("Add a map pin and a photo before it goes live")).toBeVisible();
  });

  test("archives the selected experiences and says which were skipped", async ({ page }) => {
    let sent: unknown;
    await openAsGuide(page, "/host/dashboard/listings", {
      "POST /guide/experiences/bulk-status": (r) => {
        sent = r.request().postDataJSON();
        return r.fulfill({
          json: { updated: [KAYAK.id], skipped: [{ id: MARKET.id, reason: "Restore this listing first" }] },
        });
      },
    });

    await page.getByRole("checkbox", { name: "Select Lagoon kayak and breakfast" }).click();
    await page.getByRole("checkbox", { name: "Select Balogun market morning" }).click();
    await page.getByRole("button", { name: "Archive" }).click();

    await expect(page.getByText("1 experience archived")).toBeVisible();
    await expect(page.getByText("1 experience skipped: Restore this listing first.")).toBeVisible();
    expect(sent).toEqual({ ids: [KAYAK.id, MARKET.id], action: "archive" });
  });

  test("duplicates an experience and opens the copy in the builder", async ({ page }) => {
    const copyId = "44444444-4444-4444-8444-444444444444";
    await openAsGuide(page, "/host/dashboard/listings", {
      [`POST /guide/experiences/${KAYAK.id}/duplicate`]: (r) =>
        r.fulfill({ status: 201, json: { ...KAYAK, id: copyId, status: "INACTIVE", title: "Copy of Lagoon kayak and breakfast" } }),
      [`GET /guide/experiences/${copyId}`]: (r) =>
        r.fulfill({ json: { ...KAYAK, id: copyId, status: "INACTIVE", title: "Copy of Lagoon kayak and breakfast" } }),
    });

    await page.getByRole("button", { name: "Actions for Lagoon kayak and breakfast" }).click();
    await page.getByRole("button", { name: "Duplicate" }).click();

    await expect(page).toHaveURL(new RegExp(`/host/dashboard/listings/new\\?id=${copyId}$`));
  });
});

test.describe("host bookings", () => {
  const BOOKING = {
    id: "ab12cd34-0000-4000-8000-000000000001",
    status: "confirmed",
    payment_status: "paid",
    payout_status: "pending",
    experience_id: KAYAK.id,
    experience_title: KAYAK.title,
    requested_datetime: "2099-03-07T07:30:00",
    party_size: 2,
    price_total: "30000.00",
    guide_earnings_amount: "25500.00",
    line_items: [{ label: "Adult", quantity: 2 }],
    guest: { name: "Amaka Eze", avatar_url: null, phone: "+2348012345678" },
    created_at: "2026-11-01T10:00:00",
  };
  const ABANDONED = { ...BOOKING, id: "ab12cd34-0000-4000-8000-000000000002", status: "pending", payment_status: "unpaid", guest: { name: "Chidi Okafor" } };

  test("lists the guide's paid bookings and opens one with the guest's phone", async ({ page }) => {
    await openAsGuide(page, "/host/dashboard/bookings", {
      "GET /bookings/guide": (r) => r.fulfill({ json: { items: [BOOKING, ABANDONED], total: 2, limit: 20, page: 1, has_more: false } }),
    });

    await expect(page.getByText("1 booking", { exact: true })).toBeVisible();
    await expect(page.getByText("Chidi Okafor")).toHaveCount(0);
    await page.getByRole("row", { name: /Amaka Eze/ }).click();

    const panel = page.getByRole("dialog");
    await expect(panel.getByText("AB12CD34 · Lagoon kayak and breakfast · Sat 7 Mar, 07:30 · 2 places · ₦30,000")).toBeVisible();
    await expect(panel.getByText("+2348012345678")).toBeVisible();
    await expect(panel.getByText("₦25,500")).toBeVisible();
    await expect(panel.getByRole("button", { name: "Report a no show" })).toHaveCount(0);
  });

  const hoursFromNow = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString().slice(0, 19);

  test("cancels a paid booking with a reason, and says MyJourny refunds the guest", async ({ page }) => {
    const later = { ...BOOKING, requested_datetime: hoursFromNow(72) };
    let sent: unknown = null;
    await openAsGuide(page, "/host/dashboard/bookings", {
      "GET /bookings/guide": (r) => r.fulfill({ json: { items: [later], total: 1, limit: 20, page: 1, has_more: false } }),
      "POST /bookings/guide/ab12cd34-0000-4000-8000-000000000001/cancel": (r) => {
        sent = r.request().postDataJSON();
        return r.fulfill({ json: { booking_status: "confirmed", request: { id: "r1" } } });
      },
    });

    await page.getByRole("row", { name: /Amaka Eze/ }).click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("button", { name: "Mark as complete" })).toHaveCount(0);
    await panel.getByRole("button", { name: "Cancel booking" }).click();

    const form = panel.getByRole("form", { name: "Cancel this booking" });
    await expect(form.getByText("MyJourny refunds Amaka Eze in full and lets them know. You won't be paid for this booking.")).toBeVisible();
    await expect(form.getByRole("button", { name: "Cancel the booking" })).toBeDisabled();
    await form.getByLabel("Why are you cancelling?").fill("The boat is being repaired that week");
    await form.getByRole("button", { name: "Cancel the booking" }).click();

    await expect(page.getByText("Cancelled. MyJourny will refund Amaka Eze in full and let them know.")).toBeVisible();
    expect(sent).toEqual({ reason: "The boat is being repaired that week" });
  });

  test("marks a session that has started as complete", async ({ page }) => {
    const started = { ...BOOKING, requested_datetime: hoursFromNow(-2) };
    let sent: unknown = null;
    await openAsGuide(page, "/host/dashboard/bookings", {
      "GET /bookings/guide": (r) => r.fulfill({ json: { items: [started], total: 1, limit: 20, page: 1, has_more: false } }),
      "PATCH /bookings/guide/ab12cd34-0000-4000-8000-000000000001": (r) => {
        sent = r.request().postDataJSON();
        return r.fulfill({ json: { ...started, status: "completed" } });
      },
    });

    await page.getByRole("row", { name: /Amaka Eze/ }).click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("button", { name: "Cancel booking" })).toHaveCount(0);
    await panel.getByRole("button", { name: "Mark as complete" }).click();

    await expect(page.getByText("Amaka Eze's booking is marked as complete.")).toBeVisible();
    expect(sent).toEqual({ status: "completed" });
  });

  // The session's local date today, as the browser sees it.
  const todayAt = (time: string) => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${time}`;
  };

  test("reports a no-show on today's session, and says the guide is still paid", async ({ page }) => {
    const today = { ...BOOKING, requested_datetime: todayAt("00:30:00") };
    let reported = false;
    await openAsGuide(page, "/host/dashboard/bookings", {
      "GET /bookings/guide": (r) =>
        r.fulfill({ json: { items: [reported ? { ...today, no_show_at: todayAt("01:00:00") } : today], total: 1, limit: 20, page: 1, has_more: false } }),
      "POST /bookings/guide/ab12cd34-0000-4000-8000-000000000001/no-show": (r) => {
        reported = true;
        return r.fulfill({ json: { ...today, no_show_at: todayAt("01:00:00") } });
      },
    });

    await page.getByRole("row", { name: /Amaka Eze/ }).click();
    const panel = page.getByRole("dialog");
    await panel.getByRole("button", { name: "Report a no show" }).click();

    await expect(page.getByText("Amaka Eze is marked as a no-show. You're still paid for this booking.")).toBeVisible();
    await expect(panel.getByRole("button", { name: "They did come: undo the no-show" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Report a no show" })).toHaveCount(0);
  });

  test("checks a guest in by typing their booking code on the scan page", async ({ page }) => {
    let sent: unknown = null;
    await openAsGuide(page, "/host/dashboard/bookings/scan", {
      "POST /bookings/guide/check-in": (r) => {
        sent = r.request().postDataJSON();
        return r.fulfill({ json: { ...BOOKING, requested_datetime: todayAt("07:30:00"), checked_in_at: todayAt("07:20:00") } });
      },
    });

    await expect(page.getByRole("heading", { name: "Scan tickets" })).toBeVisible();
    await page.getByLabel("Or type their booking code").fill("ab12 cd34");
    await page.getByRole("button", { name: "Check in" }).click();

    await expect(page.getByRole("status")).toContainText("Amaka Eze is checked in");
    expect(sent).toEqual({ code: "AB12CD34" });
  });

  test("says why a ticket can't be checked in", async ({ page }) => {
    await openAsGuide(page, "/host/dashboard/bookings/scan", {
      "POST /bookings/guide/check-in": (r) => r.fulfill({ status: 409, json: { detail: "This guest is already checked in." } }),
    });

    await page.getByLabel("Or type their booking code").fill("AB12CD34");
    await page.keyboard.press("Enter");

    await expect(page.getByRole("status")).toHaveText(/This guest is already checked in\./);
  });
});
