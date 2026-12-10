import { describe, expect, it } from "vitest";

import { SAMPLE_LISTINGS } from "./sample-listings";
import { SAMPLE_REVIEWS } from "./sample-reviews";

describe("SAMPLE_REVIEWS", () => {
  it("are about the sample experiences, newest first, some answered and some not", () => {
    for (const review of SAMPLE_REVIEWS) {
      expect(SAMPLE_LISTINGS.find((l) => l.id === review.experience_id)?.title).toBe(review.experience_title);
    }
    const dates = SAMPLE_REVIEWS.map((r) => r.created_at);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(SAMPLE_REVIEWS.some((r) => r.reply)).toBe(true);
    expect(SAMPLE_REVIEWS.some((r) => !r.reply)).toBe(true);
  });
});
