/** What a host notice is about. itin puts it in `meta_info.kind`. */
export type HostNotificationKind =
  | "new_booking"
  | "booking_cancelled"
  | "payout_sent"
  | "payout_failed"
  | "new_review"
  | "listing_taken_down";

/** itin's notification, as GET /notifications returns it. */
export type HostNotificationDto = {
  id: number;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
  meta_info: { kind?: string; link?: string } | null;
};

/** One notice in the bell's list. */
export type HostNotificationItem = {
  id: number;
  kind: HostNotificationKind | null;
  title: string;
  body: string;
  when: string;
  unread: boolean;
  /** Where it opens; always a host dashboard page. */
  href: string;
};
