import type { GuideReview, GuideReviewsPage, HostReviewItem, ReviewFilter } from "./guide-reviews.types";

/** itin takes replies of up to 1,000 characters. */
export const REPLY_MAX = 1000;

const DAY = 24 * 60 * 60 * 1000;

/** "today", "yesterday", "3 days ago", "last week", "2 weeks ago", "last month", "4 months ago", "last year", "2 years ago". */
export function ago(iso: string, now: Date): string {
  const days = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / DAY));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "last week";
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 60) return "last month";
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  if (days < 730) return "last year";
  return `${Math.floor(days / 365)} years ago`;
}

/** "Chiamaka O." → "CO" */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";

/** One review as the host's pages show it. `withListing` names the listing it's about. */
export function toReviewItem(review: GuideReview, now: Date, withListing = true): HostReviewItem {
  return {
    id: review.id,
    author: review.author_name,
    initials: initialsOf(review.author_name),
    avatarUrl: review.author_avatar_url ?? null,
    rating: review.rating,
    when: ago(review.created_at, now),
    listing: withListing ? review.experience_title : null,
    text: review.comment?.trim() || null,
    reply: review.reply ? { text: review.reply.text, when: ago(review.reply.replied_at, now) } : null,
  };
}

/** The bar for each star, five first, as a share of all reviews. */
export function starBars(page: Pick<GuideReviewsPage, "star_counts" | "rating_count">) {
  return [5, 4, 3, 2, 1].map((star) => {
    const count = page.star_counts[String(star)] ?? 0;
    return { star, count, percent: page.rating_count ? Math.round((count / page.rating_count) * 100) : 0 };
  });
}

/** The filter chips: everything, the ones waiting for a reply, then each star rating that has reviews. */
export function filterOptions(page: Pick<GuideReviewsPage, "star_counts" | "rating_count" | "unanswered">) {
  const options: { filter: ReviewFilter; label: string; count: number }[] = [
    { filter: "all", label: "All", count: page.rating_count },
    { filter: "unanswered", label: "Needs a reply", count: page.unanswered },
  ];
  for (const star of [5, 4, 3, 2, 1] as const) {
    const count = page.star_counts[String(star)] ?? 0;
    if (count) options.push({ filter: star, label: `${star} star${star === 1 ? "" : "s"}`, count });
  }
  return options;
}

/** The same page from a list of reviews held here (the sample), filtered and paged as itin would. */
export function pageOf(reviews: GuideReview[], filter: ReviewFilter, page: number, limit: number): GuideReviewsPage {
  const star_counts = Object.fromEntries([1, 2, 3, 4, 5].map((s) => [String(s), reviews.filter((r) => r.rating === s).length]));
  const total = reviews.length;
  const average = total ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / total) * 100) / 100 : null;
  const matching = reviews.filter((r) => (filter === "all" ? true : filter === "unanswered" ? !r.reply : r.rating === filter));
  return {
    items: matching.slice((page - 1) * limit, page * limit),
    total: matching.length,
    page,
    limit,
    average_rating: average,
    rating_count: total,
    star_counts,
    unanswered: reviews.filter((r) => !r.reply).length,
  };
}
