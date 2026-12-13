import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import type { GuideReview } from "../model/guide-reviews.types";
import { SAMPLE_REVIEWS } from "../model/sample-reviews";
import { useHostReviewList } from "./use-host-review-list";

const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const review = (over: Partial<GuideReview> = {}): GuideReview => ({
  id: "r1",
  experience_id: "e1",
  experience_title: "Lagos Island Photowalk",
  author_name: "Chiamaka O.",
  rating: 5,
  comment: "Tunde knew every street.",
  created_at: "2026-11-30T10:00:00",
  reply: null,
  ...over,
});

const page = (items: GuideReview[], over = {}) => ({
  items,
  total: items.length,
  page: 1,
  limit: 10,
  average_rating: 4.5,
  rating_count: 2,
  star_counts: { "1": 0, "2": 0, "3": 0, "4": 1, "5": 1 },
  unanswered: 1,
  ...over,
});

let asked: URLSearchParams[] = [];
beforeEach(() => {
  asked = [];
  Object.values(toast).forEach((fn) => fn.mockReset());
  server.use(
    http.get(apiUrl("/guide/reviews"), ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      return HttpResponse.json(page([review(), review({ id: "r2", rating: 4, reply: { text: "Thank you!", replied_at: "2026-12-01T10:00:00" } })]));
    }),
  );
});

const render = (props: Parameters<typeof useHostReviewList>[0] = {}) => renderHookWithProviders(() => useHostReviewList(props)).result;

describe("the list", () => {
  it("loads the host's reviews with the summary and filters", async () => {
    const result = render();
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    expect(result.current.summary).toMatchObject({ average: "4.5", count: "2 reviews" });
    expect(result.current.filters.map((f) => `${f.label} ${f.count}`)).toEqual(["All 2", "Needs a reply 1", "5 stars 1", "4 stars 1"]);
    expect(result.current.reviews[0]).toMatchObject({ author: "Chiamaka O.", listing: "Lagos Island Photowalk", replyLabel: "Reply" });
    expect(result.current.reviews[1]).toMatchObject({ replyLabel: "Edit reply", reply: { text: "Thank you!" } });
    expect(result.current.pager).toBeNull();
  });

  it("asks itin for the filter picked, from the first page", async () => {
    const result = render();
    await waitFor(() => expect(result.current.filters).toHaveLength(4));
    act(() => result.current.filters[1].onSelect());
    await waitFor(() => expect(asked.at(-1)?.get("unanswered")).toBe("true"));
    expect(result.current.filters[1].active).toBe(true);
    act(() => result.current.filters[2].onSelect());
    await waitFor(() => expect(asked.at(-1)?.get("rating")).toBe("5"));
    expect(asked.at(-1)?.get("page")).toBe("1");
  });

  it("only loads one listing's reviews on its page, without naming the listing", async () => {
    const result = render({ experienceId: "e1" });
    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    expect(asked[0].get("experience_id")).toBe("e1");
    expect(result.current.reviews[0].listing).toBeNull();
  });

  it("waits until it's needed", () => {
    const result = render({ enabled: false });
    expect(result.current.loading).toBe(false);
    expect(asked).toHaveLength(0);
  });

  it("pages through, and says why it's empty", async () => {
    server.use(http.get(apiUrl("/guide/reviews"), ({ request }) => {
      const at = Number(new URL(request.url).searchParams.get("page"));
      return HttpResponse.json(page(at === 1 ? [review()] : [], { total: 25, page: at }));
    }));
    const result = render();
    await waitFor(() => expect(result.current.pager).toMatchObject({ label: "Page 1 of 3", canPrev: false, canNext: true }));
    act(() => result.current.pager!.onNext());
    expect(result.current.pager?.label).toBe("Page 2 of 3");
    await waitFor(() => expect(result.current.empty).toBe("Reviews show up here after your first guests have been."));
  });

  it("passes on a load error", async () => {
    server.use(http.get(apiUrl("/guide/reviews"), () => HttpResponse.json({ detail: "Guide profile not found" }, { status: 404 })));
    const result = render();
    await waitFor(() => expect(result.current.error).toBe("Guide profile not found"));
  });
});

describe("replying", () => {
  it("posts a reply, then closes the box", async () => {
    let sent: unknown = null;
    server.use(http.post(apiUrl("/reviews/r1/reply"), async ({ request }) => ((sent = await request.json()), HttpResponse.json({ id: "r1" }))));
    const result = render();
    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    act(() => result.current.reviews[0].onReply());
    expect(result.current.reviews[0].box).toMatchObject({ text: "", editing: false, canSend: false, count: "0 of 1,000 characters" });
    act(() => result.current.reviews[0].box!.onChange("  Thank you, Chiamaka!  "));
    act(() => result.current.reviews[0].box!.onSend());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Reply posted. Travellers see it under the review."));
    expect(sent).toEqual({ text: "Thank you, Chiamaka!" });
    expect(result.current.reviews[0].box).toBeNull();
  });

  it("edits a reply, starting from what it says", async () => {
    let sent: unknown = null;
    server.use(http.put(apiUrl("/reviews/r2/reply"), async ({ request }) => ((sent = await request.json()), HttpResponse.json({ id: "r2" }))));
    const result = render();
    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    act(() => result.current.reviews[1].onReply());
    expect(result.current.reviews[1].box).toMatchObject({ text: "Thank you!", editing: true });
    act(() => result.current.reviews[1].box!.onChange("Thank you, see you soon!"));
    act(() => result.current.reviews[1].box!.onSend());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Reply updated."));
    expect(sent).toEqual({ text: "Thank you, see you soon!" });
  });

  it("keeps the reply to 1,000 characters, and the box open when itin refuses it", async () => {
    server.use(http.post(apiUrl("/reviews/r1/reply"), () => HttpResponse.json({ detail: "You've already replied to this review. Edit your reply instead." }, { status: 409 })));
    const result = render();
    await waitFor(() => expect(result.current.reviews).toHaveLength(2));
    act(() => result.current.reviews[0].onReply());
    act(() => result.current.reviews[0].box!.onChange("x".repeat(1200)));
    expect(result.current.reviews[0].box!.text).toHaveLength(1000);
    act(() => result.current.reviews[0].box!.onSend());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("You've already replied to this review. Edit your reply instead."));
    expect(result.current.reviews[0].box).not.toBeNull();
    act(() => result.current.reviews[0].box!.onCancel());
    expect(result.current.reviews[0].box).toBeNull();
  });
});

describe("the sample", () => {
  it("shows the design's reviews and sends nothing", () => {
    const result = render({ sample: SAMPLE_REVIEWS });
    expect(result.current.reviews.map((r) => r.author)).toEqual(SAMPLE_REVIEWS.map((r) => r.author_name));
    expect(result.current.summary?.average).toBe("4.4");
    act(() => result.current.reviews[0].onReply());
    act(() => result.current.reviews[0].box!.onChange("Thank you!"));
    act(() => result.current.reviews[0].box!.onSend());
    expect(toast.info).toHaveBeenCalledWith("This will work once your experiences are connected.");
    expect(asked).toHaveLength(0);
  });
});
