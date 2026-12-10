/** The host's one reply to a review. */
export type GuideReviewReply = { text: string; replied_at: string };

/** A review of one of the host's listings (itin GET /guide/reviews). */
export type GuideReview = {
  id: string;
  experience_id: string | null;
  experience_title: string | null;
  author_name: string;
  author_avatar_url?: string | null;
  rating: number;
  comment?: string | null;
  created_at: string;
  reply?: GuideReviewReply | null;
};

export type GuideReviewsPage = {
  items: GuideReview[];
  total: number;
  page: number;
  limit: number;
  /** Over every review shown to travellers, whatever the filter. */
  average_rating: number | null;
  rating_count: number;
  /** Reviews per star, "1" to "5". */
  star_counts: Record<string, number>;
  /** Reviews still waiting for a reply. */
  unanswered: number;
};

/** All reviews, the ones waiting for a reply, or one star rating. */
export type ReviewFilter = "all" | "unanswered" | 1 | 2 | 3 | 4 | 5;

export type GuideReviewsQuery = { page: number; filter: ReviewFilter; experienceId?: string | null };

/** One review as the host's pages show it. */
export type HostReviewItem = {
  id: string;
  author: string;
  initials: string;
  avatarUrl: string | null;
  rating: number;
  /** "3 days ago" */
  when: string;
  /** The listing it's about; left out on the listing's own page. */
  listing: string | null;
  text: string | null;
  reply: { text: string; when: string } | null;
};
