import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostReviewList } from "../view-model/use-host-review-list";
import { HostReviewListView } from "./host-review-list-view";

const list = (over: Partial<HostReviewList> = {}): HostReviewList => ({
  loading: false,
  error: null,
  summary: null,
  filters: [
    { key: "all", label: "All", count: 2, active: true, onSelect: vi.fn() },
    { key: "unanswered", label: "Needs a reply", count: 1, active: false, onSelect: vi.fn() },
  ],
  reviews: [
    {
      id: "r1", author: "Chiamaka O.", initials: "CO", avatarUrl: null, rating: 5, when: "today", listing: null,
      text: "Lovely.", reply: null, replyLabel: "Reply", onReply: vi.fn(), box: null,
    },
  ],
  empty: null,
  pager: { label: "Page 1 of 2", canPrev: false, canNext: true, onPrev: vi.fn(), onNext: vi.fn() },
  ...over,
});

describe("HostReviewListView", () => {
  it("shows the filters, the reviews and the pages", async () => {
    const props = list();
    renderWithProviders(<HostReviewListView list={props} label="Reviews" />);
    expect(screen.getByRole("button", { name: "All 2" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Needs a reply 1" }));
    expect(props.filters[1].onSelect).toHaveBeenCalled();
    expect(screen.getByRole("list", { name: "Reviews" })).toHaveTextContent("Chiamaka O.");
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Newer" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Older" }));
    expect(props.pager!.onNext).toHaveBeenCalled();
  });

  it("says when it's loading, failed or empty", () => {
    const { unmount } = renderWithProviders(<HostReviewListView list={list({ loading: true, reviews: [], filters: [], pager: null })} label="Reviews" />);
    expect(screen.getByText("Loading your reviews…")).toBeInTheDocument();
    unmount();
    const failed = renderWithProviders(<HostReviewListView list={list({ error: "Couldn't load your reviews.", reviews: [] })} label="Reviews" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load your reviews.");
    failed.unmount();
    renderWithProviders(<HostReviewListView list={list({ empty: "You've replied to every review.", reviews: [], pager: null })} label="Reviews" />);
    expect(screen.getByText("You've replied to every review.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Pages" })).not.toBeInTheDocument();
  });
});
