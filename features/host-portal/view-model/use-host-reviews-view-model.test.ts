import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostReviewsViewModel } from "./use-host-reviews-view-model";

const nav = vi.hoisted(() => ({ preview: null as string | null }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(nav.preview ? `preview=${nav.preview}` : "") }));
vi.mock("sonner", () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  window.localStorage.clear();
  nav.preview = null;
});

describe("useHostReviewsViewModel", () => {
  it("titles the page and loads the host's reviews from itin", () => {
    let asked = false;
    server.use(http.get(apiUrl("/guide/reviews"), () => ((asked = true), HttpResponse.json({ items: [], total: 0, page: 1, limit: 10, average_rating: null, rating_count: 0, star_counts: {}, unanswered: 0 }))));
    const { result } = renderHookWithProviders(() => useHostReviewsViewModel());
    expect(result.current.header).toMatchObject({ title: "Reviews", actions: [] });
    expect(result.current.loading).toBe(true);
    return waitFor(() => expect(asked).toBe(true));
  });

  it("shows the design's sample reviews for ?preview=full", () => {
    nav.preview = "full";
    const { result } = renderHookWithProviders(() => useHostReviewsViewModel());
    expect(result.current.loading).toBe(false);
    expect(result.current.reviews[0].author).toBe("Ifeoma A.");
  });
});
