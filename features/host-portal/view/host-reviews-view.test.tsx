import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostReviewsViewModel } from "../view-model/use-host-reviews-view-model";
import { HostReviewsView } from "./host-reviews-view";

const vm = (over: Partial<HostReviewsViewModel> = {}): HostReviewsViewModel => ({
  header: { title: "Reviews", subtitle: "", actions: [] },
  loading: false,
  error: null,
  summary: {
    average: "4.5",
    count: "2 reviews",
    bars: [5, 4, 3, 2, 1].map((star) => ({ star, count: star >= 4 ? 1 : 0, percent: star >= 4 ? 50 : 0 })),
  },
  filters: [],
  reviews: [
    {
      id: "r1", author: "Chiamaka O.", initials: "CO", avatarUrl: null, rating: 5, when: "today", listing: "Lagos Island Photowalk",
      text: "Lovely.", reply: null, replyLabel: "Reply", onReply: vi.fn(), box: null,
    },
  ],
  empty: null,
  pager: null,
  ...over,
});

describe("HostReviewsView", () => {
  it("shows the average, a bar per star, and the reviews", () => {
    renderWithProviders(<HostReviewsView vm={vm()} />);
    const rating = screen.getByRole("region", { name: "Your rating" });
    expect(rating).toHaveTextContent("4.5");
    expect(rating).toHaveTextContent("2 reviews");
    expect(within(rating).getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByRole("list", { name: "Reviews" })).toHaveTextContent("Lagos Island Photowalk · today");
  });

  it("leaves out the summary before the first review", () => {
    renderWithProviders(<HostReviewsView vm={vm({ summary: null, reviews: [], empty: "Reviews show up here after your first guests have been." })} />);
    expect(screen.queryByRole("region", { name: "Your rating" })).not.toBeInTheDocument();
    expect(screen.getByText("Reviews show up here after your first guests have been.")).toBeInTheDocument();
  });
});
