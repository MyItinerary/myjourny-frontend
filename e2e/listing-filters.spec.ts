import { devices, type Page, type Route } from "@playwright/test";

import { expect, mockApi, test } from "./fixtures";

const page1 = (items: unknown[]) => ({ items, total: items.length, page: 1, limit: 16, total_pages: 1 });
const CHEAP = { id: "exp-cheap", title: "Ibadan Night Market & Amala Street Food Tour", city: "Ibadan", currency: "NGN", price_from: 4000 };
const DEAR = { id: "exp-dear", title: "Obudu Mountain Resort Cable Car & Plateau Trek", city: "Calabar", currency: "NGN", price_from: 60000 };

async function openCategory(page: Page) {
  const calls: URLSearchParams[] = [];
  await mockApi(page, {
    "GET /experiences/filter": (r: Route) => {
      const params = new URL(r.request().url()).searchParams;
      if (params.get("interest")) calls.push(params);
      const max = params.get("price_max");
      return r.fulfill({ json: page1(params.get("interest") ? (max ? [CHEAP] : [CHEAP, DEAR]) : []) });
    },
  });
  await page.goto("/categories/local-food-drinks");
  await expect(page.getByText(DEAR.title).first()).toBeVisible();
  return calls;
}

test("a price filter narrows a category page", async ({ page }) => {
  const calls = await openCategory(page);

  await page.getByRole("button", { name: "More filters" }).click();
  const panel = page.getByRole("dialog", { name: "Filters" });
  await panel.getByRole("button", { name: "Under ₦5,000" }).click();
  await panel.getByRole("button", { name: /^Show / }).click();

  await expect(page.getByText(DEAR.title)).toHaveCount(0);
  await expect(page.getByText(CHEAP.title).first()).toBeVisible();
  expect(calls.at(-1)?.get("price_max")).toBe("5000");
});

test("a time of day asks for what listings store", async ({ page }) => {
  const calls = await openCategory(page);

  await page.getByRole("button", { name: "More filters" }).click();
  await page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: "Evening" }).click();

  await expect.poll(() => calls.at(-1)?.get("time_of_day")).toBe("night");
});

test.describe("on a phone", () => {
  const pixel: Record<string, unknown> = { ...devices["Pixel 7"] };
  delete pixel.defaultBrowserType;
  test.use(pixel);

  test("the Dates picker opens as a sheet at the bottom of the screen", async ({ page }) => {
    await openCategory(page);

    await page.getByRole("button", { name: "Dates" }).click();
    const sheet = page.getByRole("dialog", { name: "Dates" });
    await expect(sheet).toBeVisible();
    const box = await sheet.boundingBox();
    const viewport = page.viewportSize()!;
    expect(box).not.toBeNull();
    expect(Math.round(box!.y + box!.height)).toBeGreaterThanOrEqual(viewport.height - 2);
    expect(box!.width).toBeGreaterThanOrEqual(viewport.width - 2);
  });
});

/** A signed-in traveller who has taken the taste quiz, so subcategories show. */
async function signInAsQuizTaker(page: Page) {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "myjourny:auth",
      JSON.stringify({
        accessToken: "e2e-access",
        refreshToken: "e2e-refresh",
        user: { id: "user-1", email: "chidinma@example.com", fullName: "Chidinma Eze", avatarUrl: null },
      }),
    );
  });
}

async function openCategoryView(page: Page, path: string, { quiz = false } = {}) {
  const calls: URLSearchParams[] = [];
  if (quiz) await signInAsQuizTaker(page);
  await mockApi(page, {
    "GET /experiences/filter": (r: Route) => {
      calls.push(new URL(r.request().url()).searchParams);
      return r.fulfill({ json: page1([CHEAP]) });
    },
    "GET /profile/me": (r: Route) => r.fulfill({ json: { id: "user-1", completed: quiz, interests: ["food"] } }),
  });
  await page.goto(path);
  await expect(page.getByText(CHEAP.title).first()).toBeVisible();
  return calls;
}

test.describe("a category picked", () => {
  test("the row shows the category, its subcategories, Dates, Time of day and Price, and no other category", async ({ page }) => {
    await openCategoryView(page, "/categories/local-food-drinks", { quiz: true });

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Local food & drinks in Lagos");
    await expect(page.getByRole("button", { name: "Local food & drinks", pressed: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Street food & markets" })).toBeVisible();
    for (const name of ["Dates", "Time of day", "Price"]) await expect(page.getByRole("button", { name })).toBeVisible();
    await expect(page.getByRole("button", { name: "Culture & history" })).toHaveCount(0);
  });

  test("a subcategory picked in the row is in the link, kept on a refresh, and matches the panel", async ({ page }) => {
    const calls = await openCategoryView(page, "/categories/local-food-drinks", { quiz: true });

    await page.getByRole("button", { name: "Cafés & coffee culture" }).click();
    await expect(page).toHaveURL(/\/categories\/local-food-drinks\?subcategory=cafes-coffee-culture$/);
    await expect.poll(() => calls.at(-1)?.get("interest")).toBe("cafes-coffee-culture");

    await page.reload();
    await expect(page.getByRole("button", { name: "Cafés & coffee culture", pressed: true })).toBeVisible();
    await page.getByRole("button", { name: "More filters" }).click();
    const panel = page.getByRole("dialog", { name: "Filters" });
    await expect(panel.getByRole("button", { name: "Cafés & coffee culture", pressed: true })).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Type" })).toHaveCount(0);
  });

  test("before the quiz, the row has no subcategories and the panel offers the quiz", async ({ page }) => {
    await openCategoryView(page, "/categories/local-food-drinks");

    await expect(page.getByRole("button", { name: "Street food & markets" })).toHaveCount(0);
    await expect(page.getByText(/taste quiz/i)).toHaveCount(0);
    await page.getByRole("button", { name: "More filters" }).click();
    await expect(page.getByRole("dialog", { name: "Filters" }).getByText("Take the taste quiz to filter by subcategory")).toBeVisible();
  });

  test("its X leaves for every result, keeping the dates, with the full row back", async ({ page }) => {
    await openCategoryView(page, "/categories/local-food-drinks?date=2030-06-01");

    await page.getByRole("button", { name: "Remove Local food & drinks", exact: true }).click();
    await expect(page).toHaveURL(/\/search\?date=2030-06-01$/);
    await expect(page.getByRole("button", { name: "Culture & history" })).toBeVisible();
  });
});
