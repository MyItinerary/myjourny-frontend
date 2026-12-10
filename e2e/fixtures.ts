import { test as base, type Page, type Route } from "@playwright/test";

import { E2E_API_URL } from "../playwright.config";

type Handler = (route: Route) => Promise<void> | void;

// Endpoints that answer with an object, not a list: an empty `[]` would crash
// the pages that read them. Specs override these with real-looking data.
const OBJECT_DEFAULTS: Record<string, unknown> = {
  "GET /guide/dashboard": {
    generated_at: "2026-09-19T09:00:00",
    upcoming_sessions: [],
    needs_you: [],
    earnings: [],
    counts: {
      listings: { total: 0, active: 0, inactive: 0, draft: 0 },
      bookings: { total: 0, upcoming: 0, completed: 0, cancelled: 0 },
    },
    reviews: { average_rating: null, rating_count: 0, recent: [] },
  },
  "GET /guide/earnings": { totals: [], bookings: [] },
};

/**
 * Stub every call to the itin API. Unmatched GETs return `[]` (enough for
 * list endpoints to render empty states); unmatched writes return 404 so a
 * spec that forgets to stub a mutation fails visibly.
 *
 *   await mockApi(page, { "POST /auth/login": (r) => r.fulfill({ status: 401, json: { detail: "Bad creds" } }) });
 */
export async function mockApi(page: Page, overrides: Record<string, Handler> = {}) {
  await page.route(`${E2E_API_URL}/**`, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const key = `${request.method()} ${pathname.replace(/\/$/, "")}`;
    const handler = overrides[key];
    if (handler) return handler(route);
    if (key in OBJECT_DEFAULTS) return route.fulfill({ status: 200, json: OBJECT_DEFAULTS[key] });
    if (request.method() === "GET") return route.fulfill({ status: 200, json: [] });
    return route.fulfill({ status: 404, json: { detail: `Unstubbed ${key}` } });
  });
}

// Third-party scripts (Google Identity Services) would make E2E depend on the
// internet and inject extra UI, such as the "Continue with Google" button. Block them.
const BLOCKED_THIRD_PARTY = ["https://accounts.google.com/**", "https://apis.google.com/**"];

export const test = base.extend<{ api: void }>({
  api: [
    async ({ page }, use) => {
      for (const pattern of BLOCKED_THIRD_PARTY) await page.route(pattern, (route) => route.abort());
      await mockApi(page);
      await use();
    },
    { auto: true },
  ],
});

export { expect } from "@playwright/test";
