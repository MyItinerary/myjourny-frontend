import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostReviewCard, ReplyBox } from "../view-model/use-host-review-list";
import { HostReviewCardView } from "./host-review-card-view";

const card = (over: Partial<HostReviewCard> = {}): HostReviewCard => ({
  id: "r1",
  author: "Chiamaka O.",
  initials: "CO",
  avatarUrl: null,
  rating: 4,
  when: "3 days ago",
  listing: "Lagos Island Photowalk",
  text: "Tunde knew every street.",
  reply: null,
  replyLabel: "Reply",
  onReply: vi.fn(),
  box: null,
  ...over,
});

const box = (over: Partial<ReplyBox> = {}): ReplyBox => ({
  text: "Thank you!",
  count: "10 of 1,000 characters",
  editing: false,
  sending: false,
  canSend: true,
  onChange: vi.fn(),
  onSend: vi.fn(),
  onCancel: vi.fn(),
  ...over,
});

const renderCard = (review: HostReviewCard) =>
  renderWithProviders(
    <ul>
      <HostReviewCardView review={review} />
    </ul>,
  );

describe("HostReviewCardView", () => {
  it("shows who, which listing, when, the stars and the review, with a Reply button", async () => {
    const review = card();
    renderCard(review);
    expect(screen.getByText("Chiamaka O.")).toBeInTheDocument();
    expect(screen.getByText("Lagos Island Photowalk · 3 days ago")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "4 out of 5 stars" })).toBeInTheDocument();
    expect(screen.getByText("Tunde knew every street.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(review.onReply).toHaveBeenCalled();
  });

  it("shows the host's reply and offers to edit it", () => {
    renderCard(card({ listing: null, reply: { text: "Thank you, Chiamaka!", when: "yesterday" }, replyLabel: "Edit reply" }));
    expect(screen.getByText("3 days ago")).toBeInTheDocument();
    expect(screen.getByText("Thank you, Chiamaka!")).toBeInTheDocument();
    expect(screen.getByText(/Your reply/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit reply" })).toBeInTheDocument();
  });

  it("writes, sends and cancels a reply in the box", async () => {
    const open = box();
    renderCard(card({ box: open }));
    const field = screen.getByRole("textbox", { name: "Your reply to Chiamaka O." });
    expect(field).toHaveValue("Thank you!");
    await userEvent.type(field, "!");
    expect(open.onChange).toHaveBeenCalledWith("Thank you!!");
    expect(screen.getByText("10 of 1,000 characters")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Post reply" }));
    expect(open.onSend).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(open.onCancel).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Reply" })).not.toBeInTheDocument();
  });

  it("says Save reply when editing, and holds the button while it can't send", () => {
    renderCard(card({ box: box({ editing: true, canSend: false }) }));
    expect(screen.getByRole("button", { name: "Save reply" })).toBeDisabled();
  });

  it("says it's posting while it sends", () => {
    renderCard(card({ box: box({ sending: true, canSend: false }) }));
    expect(screen.getByRole("button", { name: "Posting…" })).toBeDisabled();
  });
});
