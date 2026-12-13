/** One of the guide's own experiences, as itin's guide endpoints send it
 * (`GET /guide/experiences` and `GET /guide/experiences/{id}`). Only the
 * fields the dashboard reads. */
export type GuideExperience = {
  id: string;
  /** ACTIVE is live; INACTIVE is incomplete, taken down, hidden, paused or archived. */
  status: string;
  /** Why an admin took it down. */
  review_note?: string | null;
  /** When the host hid it from search, paused new bookings or archived it. */
  hidden_at?: string | null;
  paused_at?: string | null;
  archived_at?: string | null;
  title: string;
  headline?: string | null;
  description?: string | null;
  city?: string | null;
  country?: string | null;
  currency?: string | null;
  duration_minutes?: number | null;
  group_size_min?: number | null;
  group_size_max?: number | null;
  interest_tags?: string[] | null;
  schedule_type?: string | null;
  recurrence_days?: string[] | null;
  start_times?: string[] | null;
  price_from?: number | null;
  /** How the cheapest ticket is charged: per_person, per_booking or per_day. */
  price_unit?: string | null;
  rating?: number | null;
  review_count?: number;
  cover_image_url?: string | null;
  /** What it still needs before it can go live (publish checklist keys). */
  missing_for_publish?: string[] | null;
  // The single listing also has these.
  whats_included?: string[] | null;
  whats_not_included?: string[] | null;
  meeting_instructions?: string | null;
  meeting_landmark?: string | null;
  /** Every place the experience goes, main meeting point first (itin#156). Older listings have none. */
  locations?: ExperienceLocationDto[] | null;
  fitness_level?: string | null;
  age_policy?: string | null;
  min_age?: number | null;
  weather_dependent?: boolean;
  languages?: string[] | null;
  pickup_available?: boolean;
  pickup_note?: string | null;
  // Read back into the builder when the guide edits it.
  latitude?: number | null;
  longitude?: number | null;
  meeting_photo_url?: string | null;
  images?: string[] | null;
  accessibility?: string | null;
  accessibility_note?: string | null;
  what_to_bring_items?: string[] | null;
  refund_policy?: string | null;
  free_cancellation_hours?: number | null;
  event_start_date?: string | null;
  recurrence_interval?: number | null;
  recurrence_end_date?: string | null;
  area?: string | null;
  // Optional extras; guests see each only when it is set.
  tags?: string[] | null;
  swim_requirement?: string | null;
  dietary_options?: string[] | null;
  what_to_wear_items?: string[] | null;
  host_note?: string | null;
};

/** What the host can do to a listing from the dashboard (`POST /guide/experiences/{id}/status`). */
export type GuideListingAction = "hide" | "show" | "pause" | "resume" | "archive" | "unarchive";

/** `POST /guide/experiences/bulk-status`: listings the action didn't fit are skipped, with why. */
export type GuideBulkResult = {
  updated: string[];
  skipped: { id: string; reason: string; missing?: string[] | null }[];
};

/** Interest category slug -> its name, for the Category column. */
export type CategoryNames = Record<string, string>;

/** One place an experience goes, as itin stores it. */
export type ExperienceLocationDto = {
  name: string;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  area?: string | null;
};
