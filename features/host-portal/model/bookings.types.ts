export type BookingTab = "Requests" | "Upcoming" | "Completed" | "Cancelled";

/** How the table words where a booking is in its life. */
export type BookingStatusLabel =
  | "Waiting on you"
  | "Confirmed"
  | "Checked in"
  | "No show"
  | "Cancelling"
  | "Completed"
  | "Paid out"
  | "Cancelled by guest"
  | "Cancelled";

export type BookingWhen = "today" | "tomorrow" | "later" | "past";

export type HostBooking = {
  id: string;
  /** "MJ-4502" */
  ref: string;
  tab: BookingTab;
  /** Where the experience's date sits relative to today. */
  when: BookingWhen;
  listing: string;
  /** "Sat 20 Sept" */
  date: string;
  name: string;
  avatarUrl: string | null;
  /** A line under the name in the table: "Nut allergy". */
  rowNote: string;
  /** "Photowalk · Sat 20 Sept, 16:00" */
  line: string;
  /** "2 places · ₦20,000" */
  money: string;
  guests: number;
  /** YYYY-MM-DD of the experience, "" when not set; for ordering. */
  sortDate?: string;
  /** What the host receives, as a number. */
  netValue?: number;
  /** What they pay and what the host receives, formatted. */
  gross: string;
  net: string;
  status: BookingStatusLabel;
  /** Scanned in at the meeting point. */
  checkedIn?: boolean;
  /** Reported as a no-show (they keep no refund; the guide is still paid). */
  noShow?: boolean;
  /** A cancellation is with MyJourny for the refund. */
  cancelling?: boolean;
  /** Whether money was paid (so cancelling goes through a refund). */
  paid?: boolean;
  /** Session start and end as UTC times in ms, when known. */
  startsAt?: number | null;
  endsAt?: number | null;
  isRequest: boolean;
  /** "You have 2 hours to answer this", for requests. */
  deadline: string | null;
  notes: string;
  contact: string;
  facts: { label: string; value: string }[];
  timeline: { title: string; body: string }[];
  cancelNote: string | null;
};

export type BookingFilters = {
  q: string;
  status: BookingTab | "All";
  listing: string;
  when: BookingWhenFilter;
};

export type BookingWhenFilter = "All dates" | "Today" | "Tomorrow" | "Still to come" | "Already run";
