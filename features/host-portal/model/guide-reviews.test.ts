import { describe, expect, it } from "vitest";

import { ago, filterOptions, initialsOf, pageOf, starBars, toReviewItem } from "./guide-reviews";
import type { GuideReview } from "./guide-reviews.types";
import { SAMPLE_REVIEWS } from "./sample-reviews";

const NOW = new Date("2026-12-03T23:59:59");

const review = (over: Partial<GuideReview> = {}): GuideReview => ({
  id: "r1",
  experience_id: "e1",
  experience_title: "Lagos Island Photowalk",
  author_name: "Chiamaka Obi",
  rating: 4,
  comment: "  Tunde knew every street.  ",
  created_at: "2026-11-30T10:00:00",
  ...over,
});

describe("ago", () => {
  it.each([
    ["2026-12-03T08:00:00", "today"],
    ["2026-12-02T08:00:00", "yesterday"],
    ["2026-11-29T08:00:00", "4 days ago"],
    ["2026-11-24T08:00:00", "last week"],
    ["2026-11-10T08:00:00", "3 weeks ago"],
    ["2026-10-20T08:00:00", "last month"],
    ["2026-07-01T08:00:00", "5 months ago"],
    ["2025-10-01T08:00:00", "last year"],
    ["2023-10-01T08:00:00", "3 years ago"],
  ])("%s is %s", (iso, said) => {
    expect(ago(iso, NOW)).toBe(said);
  });
});

describe("toReviewItem", () => {
  it("names the author, the listing and when, and trims the text", () => {
    expect(toReviewItem(review(), NOW)).toEqual({
      id: "r1",
      author: "Chiamaka Obi",
      initials: "CO",
      avatarUrl: null,
      rating: 4,
      when: "3 days ago",
      listing: "Lagos Island Photowalk",
      text: "Tunde knew every street.",
      reply: null,
    });
  });

  it("leaves out the listing on its own page, and shows the reply", () => {
    const item = toReviewItem(review({ comment: " ", reply: { text: "Thank you!", replied_at: "2026-12-03T09:00:00" } }), NOW, false);
    expect(item).toMatchObject({ listing: null, text: null, reply: { text: "Thank you!", when: "today" } });
  });

  it("has initials for any name", () => {
    expect(initialsOf("Ifeoma A.")).toBe("IA");
    expect(initialsOf("Deleted user")).toBe("DU");
    expect(initialsOf("")).toBe("?");
  });
});

describe("the summary and filters", () => {
  const page = { rating_count: 4, unanswered: 1, star_counts: { "1": 0, "2": 0, "3": 1, "4": 1, "5": 2 } };

  it("draws a bar per star, five first", () => {
    expect(starBars(page)).toEqual([
      { star: 5, count: 2, percent: 50 },
      { star: 4, count: 1, percent: 25 },
      { star: 3, count: 1, percent: 25 },
      { star: 2, count: 0, percent: 0 },
      { star: 1, count: 0, percent: 0 },
    ]);
    expect(starBars({ rating_count: 0, star_counts: {} })[0]).toEqual({ star: 5, count: 0, percent: 0 });
  });

  it("offers all, the ones needing a reply, and only the star ratings that have reviews", () => {
    expect(filterOptions(page)).toEqual([
      { filter: "all", label: "All", count: 4 },
      { filter: "unanswered", label: "Needs a reply", count: 1 },
      { filter: 5, label: "5 stars", count: 2 },
      { filter: 4, label: "4 stars", count: 1 },
      { filter: 3, label: "3 stars", count: 1 },
    ]);
  });
});

describe("pageOf", () => {
  it("filters and pages the sample as itin would", () => {
    const all = pageOf(SAMPLE_REVIEWS, "all", 1, 2);
    expect(all).toMatchObject({ total: 5, rating_count: 5, unanswered: 3, average_rating: 4.4 });
    expect(all.items.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(pageOf(SAMPLE_REVIEWS, "all", 3, 2).items.map((r) => r.id)).toEqual(["r5"]);
    expect(pageOf(SAMPLE_REVIEWS, "unanswered", 1, 10).items.every((r) => !r.reply)).toBe(true);
    expect(pageOf(SAMPLE_REVIEWS, 3, 1, 10).items.map((r) => r.author_name)).toEqual(["Yemi B."]);
    expect(pageOf([], "all", 1, 10)).toMatchObject({ total: 0, average_rating: null });
  });
});
