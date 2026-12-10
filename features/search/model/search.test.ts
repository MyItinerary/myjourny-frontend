import { existsSync } from "node:fs";
import { join } from "node:path";

import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import {
  startOfToday,
  toIsoDay,
  formatGuests,
  withDate,
  withGuests,
  DEFAULT_ACTIVITIES,
  DEFAULT_DESTINATIONS,
  EVENT_ICON,
  FALLBACK_IMAGE,
  formatExperienceSubtitle,
  searchExperiencesQueryKey,
  useSearchExperiences,
} from "./search";

describe("search model constants & mappers", () => {
  it("provides default destinations, activities, and fallback image", () => {
    expect(DEFAULT_DESTINATIONS.length).toBeGreaterThan(0);
    expect(DEFAULT_ACTIVITIES.length).toBeGreaterThan(0);
    expect(FALLBACK_IMAGE).toBe("/images/home/experiences/kayaking.jpg");
  });

  it("only suggests activities that are real interest categories, so each one opens a page with results", () => {
    // The interest category and subcategory slugs GET /categories returns.
    const interestSlugs = new Set([
      "local-food-drinks", "street-food-markets", "cafes-coffee-culture", "bars-nightlife-drinks",
      "culture-history", "museums-heritage-sites", "local-traditions-festivals", "historic-neighborhoods-landmarks",
      "nature-outdoors", "hiking-trails", "beaches-waterfronts", "parks-green-spaces",
      "art-creativity", "galleries-exhibitions", "street-art-murals", "design-creative-spaces",
      "wellness-calm", "spas-massage", "yoga-meditation", "quiet-retreats-nature-escapes",
      "street-life", "markets-vendors", "neighborhood-walks", "local-hangout-spots",
      "events-live-shows", "concerts-festivals", "comedy-theatre", "sports-watch-parties",
    ]);
    expect(DEFAULT_ACTIVITIES.filter((a) => !interestSlugs.has(a.id)).map((a) => a.id)).toEqual([]);
  });

  it("formats the searched day for links and the API", () => {
    expect(toIsoDay(new Date(2030, 0, 5))).toBe("2030-01-05");
    expect(withDate("/cities/lagos", "2030-01-05")).toBe("/cities/lagos?date=2030-01-05");
    expect(withDate("/cities/lagos", "2030-01-05", "2030-01-07")).toBe("/cities/lagos?date=2030-01-05&until=2030-01-07");
    expect(withDate("/cities/lagos", null)).toBe("/cities/lagos");
    expect(withDate("/search?q=jazz", "2030-01-05", "2030-01-07")).toBe("/search?q=jazz&date=2030-01-05&until=2030-01-07");
    expect(startOfToday(new Date(2030, 0, 5, 17, 30))).toEqual(new Date(2030, 0, 5));
  });

  it("adds the party size and children to a results link only when given", () => {
    expect(withGuests("/cities/lagos", 3, false)).toBe("/cities/lagos?guests=3");
    expect(withGuests("/cities/lagos?date=2030-01-05", 2, true)).toBe("/cities/lagos?date=2030-01-05&guests=2&children=true");
    expect(withGuests("/cities/lagos", 0, true)).toBe("/cities/lagos?children=true");
    expect(withGuests("/cities/lagos", 0, false)).toBe("/cities/lagos");
  });

  it("builds consistent query keys", () => {
    const key = searchExperiencesQueryKey("Lagos", 5);
    expect(key).toEqual(["experiences", "filter", { search: "lagos", limit: 5 }]);
  });

  it("formats experience subtitle correctly", () => {
    expect(
      formatExperienceSubtitle({
        city: "Lagos",
        price_from: 15000,
        currency: "NGN",
      }),
    ).toBe("Lagos · from NGN 15,000");

    expect(
      formatExperienceSubtitle({
        city: null,
        price_from: 5000,
        currency: "USD",
      }),
    ).toBe("from USD 5,000");

    expect(
      formatExperienceSubtitle({
        city: "Abuja",
        headline: "Pottery workshop",
      }),
    ).toBe("Abuja · Pottery workshop");

    expect(
      formatExperienceSubtitle({
        city: null,
      }),
    ).toBe("Experience");
  });
});

describe("useSearchExperiences", () => {
  it("fetches experiences matching the search query", async () => {
    let capturedSearch: string | null = null;
    server.use(
      http.get(apiUrl("/experiences/filter"), ({ request }) => {
        capturedSearch = new URL(request.url).searchParams.get("search");
        return HttpResponse.json({
          items: [
            {
              id: "exp-1",
              title: "Nike Art Gallery Deep Dive",
              city: "Lagos",
              price_from: 15000,
              currency: "NGN",
            },
          ],
          total: 1,
        });
      }),
    );

    const { result } = renderHookWithProviders(() =>
      useSearchExperiences({ search: "Nike", limit: 5 }),
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(capturedSearch).toBe("Nike");
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].title).toBe("Nike Art Gallery Deep Dive");
  });

  it("does not fetch if search query is shorter than 2 characters", () => {
    const { result } = renderHookWithProviders(() =>
      useSearchExperiences({ search: "a", limit: 5 }),
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.data).toBeUndefined();
  });
});

describe("formatGuests", () => {
  it("names each group picked", () => {
    expect(formatGuests({ adults: 0, children: 2, infants: 0 })).toBe("2 children");
    expect(formatGuests({ adults: 1, children: 1, infants: 0 })).toBe("1 adult, 1 child");
    expect(formatGuests({ adults: 2, children: 0, infants: 1 })).toBe("2 adults, 1 infant");
    expect(formatGuests({ adults: 0, children: 0, infants: 0 })).toBe("");
  });
});

describe("DEFAULT_ACTIVITIES icons", () => {
  it("gives every activity its category illustration, and each one is on disk", () => {
    for (const act of DEFAULT_ACTIVITIES) {
      expect(act.icon, act.label).toBe(`/images/discovery/categories/${act.id}.png`);
      expect(existsSync(join(process.cwd(), "public", act.icon!)), act.icon).toBe(true);
    }
    expect(existsSync(join(process.cwd(), "public", EVENT_ICON))).toBe(true);
  });
});
