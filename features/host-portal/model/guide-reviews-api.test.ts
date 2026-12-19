import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { reviewParams, useGuideReviews, useReplyToReview } from "./guide-reviews-api";

const PAGE = { items: [], total: 0, page: 1, limit: 10, average_rating: null, rating_count: 0, star_counts: {}, unanswered: 0 };

describe("reviewParams", () => {
  it("asks itin for the filter picked", () => {
    expect(reviewParams({ page: 2, filter: "all" })).toEqual({ page: 2, limit: 10 });
    expect(reviewParams({ page: 1, filter: 4 })).toEqual({ page: 1, limit: 10, rating: 4 });
    expect(reviewParams({ page: 1, filter: "unanswered", experienceId: "e1" })).toEqual({
      page: 1,
      limit: 10,
      unanswered: true,
      experience_id: "e1",
    });
  });
});

describe("useGuideReviews", () => {
  it("loads a page of the host's reviews", async () => {
    let asked = "";
    server.use(
      http.get(apiUrl("/guide/reviews"), ({ request }) => {
        asked = new URL(request.url).search;
        return HttpResponse.json({ ...PAGE, total: 1 });
      }),
    );
    const { result } = renderHookWithProviders(() => useGuideReviews({ page: 1, filter: 5 }));
    await waitFor(() => expect(result.current.data?.total).toBe(1));
    expect(asked).toBe("?page=1&limit=10&rating=5");
  });

  it("asks for nothing when it isn't needed", () => {
    const { result } = renderHookWithProviders(() => useGuideReviews({ page: 1, filter: "all" }, false));
    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useReplyToReview", () => {
  it("posts the first reply and puts a change to it", async () => {
    const sent: string[] = [];
    const answer = async ({ request }: { request: Request }) => {
      sent.push(`${request.method} ${JSON.stringify(await request.json())}`);
      return HttpResponse.json({ id: "r1" });
    };
    server.use(http.post(apiUrl("/reviews/r1/reply"), answer), http.put(apiUrl("/reviews/r1/reply"), answer));
    const { result } = renderHookWithProviders(() => useReplyToReview());
    await act(() => result.current.mutateAsync({ id: "r1", text: "Thank you!" }));
    await act(() => result.current.mutateAsync({ id: "r1", text: "Thank you, see you soon!", edit: true }));
    expect(sent).toEqual(['POST {"text":"Thank you!"}', 'PUT {"text":"Thank you, see you soon!"}']);
  });
});
