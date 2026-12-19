import type { Page, Route } from "@playwright/test";

import { expect, mockApi, test } from "./fixtures";

const REVIEW = {
  id: "44444444-4444-4444-8444-444444444444",
  experience_id: "11111111-1111-4111-8111-111111111111",
  experience_title: "Lagoon kayak and breakfast",
  author_name: "Chiamaka O.",
  author_avatar_url: null,
  rating: 5,
  comment: "We paddled out past the fishing boats and ate breakfast on the sandbank.",
  created_at: "2026-11-29T09:00:00",
  reply: null as null | { text: string; replied_at: string },
};
const ANSWERED = {
  ...REVIEW,
  id: "55555555-5555-4555-8555-555555555555",
  author_name: "Segun A.",
  rating: 4,
  comment: "Great morning, but bring a towel.",
  created_at: "2026-11-15T09:00:00",
  reply: { text: "Thank you, Segun. Towels are on the packing list now.", replied_at: "2026-11-16T09:00:00" },
};

const page_ = (items: object[], unanswered: number) => ({
  items,
  total: items.length,
  page: 1,
  limit: 10,
  average_rating: 4.5,
  rating_count: 2,
  star_counts: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 1 },
  unanswered,
});

async function openReviews(page: Page, overrides: Record<string, (route: Route) => unknown>) {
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
  await page.goto("/host/dashboard/reviews");
}

test.describe("host reviews", () => {
  test("a host reads their reviews and replies to one", async ({ page }) => {
    let replied: unknown = null;
    await openReviews(page, {
      "GET /guide/reviews": (r) => {
        const answered = replied !== null;
        const first = answered ? { ...REVIEW, reply: { text: "Thank you, Chiamaka! See you on the water again.", replied_at: "2026-12-03T09:00:00" } } : REVIEW;
        const onlyUnanswered = new URL(r.request().url()).searchParams.get("unanswered") === "true";
        const items = onlyUnanswered ? (answered ? [] : [REVIEW]) : [first, ANSWERED];
        return r.fulfill({ json: page_(items, answered ? 0 : 1) });
      },
      [`POST /reviews/${REVIEW.id}/reply`]: async (r) => {
        replied = r.request().postDataJSON();
        return r.fulfill({ json: { ...REVIEW, reply: { text: "Thank you, Chiamaka! See you on the water again.", replied_at: "2026-12-03T09:00:00" } } });
      },
    });

    await expect(page.getByRole("navigation", { name: "Guide portal" }).getByRole("link", { name: "Reviews" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("region", { name: "Your rating" })).toContainText("4.5");
    const reviews = page.getByRole("list", { name: "Reviews", exact: true });
    await expect(reviews).toContainText("Chiamaka O.");
    await expect(reviews).toContainText("Thank you, Segun. Towels are on the packing list now.");

    await page.getByRole("button", { name: /^Needs a reply/ }).click();
    await expect(reviews.getByRole("listitem")).toHaveCount(1);

    await page.getByRole("button", { name: "Reply", exact: true }).click();
    await page.getByRole("textbox", { name: "Your reply to Chiamaka O." }).fill("Thank you, Chiamaka! See you on the water again.");
    await page.getByRole("button", { name: "Post reply" }).click();

    await expect(page.getByText("Reply posted. Travellers see it under the review.")).toBeVisible();
    expect(replied).toEqual({ text: "Thank you, Chiamaka! See you on the water again." });
    await expect(page.getByText("You've replied to every review.")).toBeVisible();
    await page.getByRole("button", { name: /^All/ }).click();
    await expect(reviews).toContainText("Thank you, Chiamaka! See you on the water again.");
  });
});
