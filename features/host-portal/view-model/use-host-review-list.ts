import { useState } from "react";
import { toast } from "sonner";

import { apiErrorMessage } from "@/lib/api-error";

import { filterOptions, pageOf, REPLY_MAX, starBars, toReviewItem } from "../model/guide-reviews";
import { REVIEWS_PER_PAGE, useGuideReviews, useReplyToReview } from "../model/guide-reviews-api";
import type { GuideReview, HostReviewItem, ReviewFilter } from "../model/guide-reviews.types";
import { useToday } from "./use-today";

const NOT_CONNECTED = "This will work once your experiences are connected.";

/** The reply box under a review while the host writes or edits a reply. */
export type ReplyBox = {
  text: string;
  /** "120 of 1,000 characters" */
  count: string;
  editing: boolean;
  sending: boolean;
  canSend: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
  onCancel: () => void;
};

export type HostReviewCard = HostReviewItem & {
  /** "Reply", or "Edit reply" once they have. */
  replyLabel: string;
  onReply: () => void;
  /** Open under this review. */
  box: ReplyBox | null;
};

export type HostReviewList = {
  loading: boolean;
  error: string | null;
  /** The average and a bar per star; null until there's a review. */
  summary: { average: string; count: string; bars: { star: number; count: number; percent: number }[] } | null;
  filters: { key: string; label: string; count: number; active: boolean; onSelect: () => void }[];
  reviews: HostReviewCard[];
  /** Why the list is empty, for the filter picked. */
  empty: string | null;
  pager: { label: string; canPrev: boolean; canNext: boolean; onPrev: () => void; onNext: () => void } | null;
};

const EMPTY: Record<"all" | "unanswered" | "stars", string> = {
  all: "Reviews show up here after your first guests have been.",
  unanswered: "You've replied to every review.",
  stars: "No reviews with this rating.",
};

/** Reviews of the host's listings (or of one, `experienceId`), the filter chips, paging, and
 * the reply box. `sample` is the design's preview data: read-only, nothing is sent. */
export function useHostReviewList({
  experienceId = null,
  sample = null,
  enabled = true,
}: {
  experienceId?: string | null;
  sample?: GuideReview[] | null;
  enabled?: boolean;
}): HostReviewList {
  const today = useToday();
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<{ id: string; text: string; editing: boolean } | null>(null);
  const query = useGuideReviews({ page, filter, experienceId }, enabled && !sample);
  const reply = useReplyToReview();

  const data = sample ? pageOf(sample, filter, page, REVIEWS_PER_PAGE) : query.data;
  const now = today ? new Date(`${today}T23:59:59`) : null;

  const send = () => {
    if (!open) return;
    if (sample) {
      toast.info(NOT_CONNECTED);
      return;
    }
    const text = open.text.trim();
    if (!text) return;
    reply.mutate(
      { id: open.id, text, edit: open.editing },
      {
        onSuccess: () => {
          toast.success(open.editing ? "Reply updated." : "Reply posted. Travellers see it under the review.");
          setOpen(null);
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Couldn't post your reply. Please try again.")),
      },
    );
  };

  const box = (id: string): ReplyBox | null =>
    open?.id === id
      ? {
          text: open.text,
          count: `${open.text.length.toLocaleString("en-GB")} of ${REPLY_MAX.toLocaleString("en-GB")} characters`,
          editing: open.editing,
          sending: reply.isPending,
          canSend: open.text.trim().length > 0 && !reply.isPending,
          onChange: (text) => setOpen({ ...open, text: text.slice(0, REPLY_MAX) }),
          onSend: send,
          onCancel: () => setOpen(null),
        }
      : null;

  const pick = (next: ReviewFilter) => {
    setFilter(next);
    setPage(1);
    setOpen(null);
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / REVIEWS_PER_PAGE)) : 1;
  const turn = (to: number) => {
    setPage(to);
    setOpen(null);
  };

  return {
    loading: !sample && enabled && query.isPending,
    error: !sample && query.isError ? apiErrorMessage(query.error, "Couldn't load your reviews. Please try again.") : null,
    summary:
      data && data.rating_count && data.average_rating !== null
        ? {
            average: data.average_rating.toFixed(1),
            count: `${data.rating_count} review${data.rating_count === 1 ? "" : "s"}`,
            bars: starBars(data),
          }
        : null,
    filters: data
      ? filterOptions(data).map((option) => ({
          key: String(option.filter),
          label: option.label,
          count: option.count,
          active: option.filter === filter,
          onSelect: () => pick(option.filter),
        }))
      : [],
    reviews:
      data && now
        ? data.items.map((review) => {
            const item = toReviewItem(review, now, !experienceId);
            return {
              ...item,
              replyLabel: item.reply ? "Edit reply" : "Reply",
              onReply: () => setOpen({ id: item.id, text: item.reply?.text ?? "", editing: !!item.reply }),
              box: box(item.id),
            };
          })
        : [],
    empty: data && data.items.length === 0 ? EMPTY[filter === "all" ? "all" : filter === "unanswered" ? "unanswered" : "stars"] : null,
    pager:
      data && pages > 1
        ? {
            label: `Page ${page} of ${pages}`,
            canPrev: page > 1,
            canNext: page < pages,
            onPrev: () => turn(Math.max(1, page - 1)),
            onNext: () => turn(Math.min(pages, page + 1)),
          }
        : null,
  };
}
