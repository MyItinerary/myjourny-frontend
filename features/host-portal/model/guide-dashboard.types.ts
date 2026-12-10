export type GuideDashboardSession = {
  experience_id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  timezone: string | null;
  booking_count: number;
  guest_count: number;
};

export type GuideDashboardAction = {
  type: "listing_taken_down" | "listing_missing_details" | "session_starting_soon";
  title: string;
  message: string | null;
  experience_id: string | null;
  experience_title: string | null;
  starts_at: string | null;
  missing_details: string[];
};

export type GuideDashboardEarning = {
  currency: string;
  earned: string;
  pending: string;
  paid_out: string;
};

export type GuideDashboardReview = {
  id: string;
  experience_id: string | null;
  experience_title: string | null;
  author_name: string;
  author_avatar_url: string | null;
  rating: number;
  comment: string | null;
  created_at: string;
};

export type GuideDashboard = {
  generated_at: string;
  upcoming_sessions: GuideDashboardSession[];
  needs_you: GuideDashboardAction[];
  earnings: GuideDashboardEarning[];
  counts: {
    listings: { total: number; active: number; inactive: number; draft: number };
    bookings: { total: number; upcoming: number; completed: number; cancelled: number };
  };
  reviews: {
    average_rating: number | null;
    rating_count: number;
    recent: GuideDashboardReview[];
  };
};

export type GuideVerification = {
  status: string;
  applicant_type: "individual" | "business" | null;
};
