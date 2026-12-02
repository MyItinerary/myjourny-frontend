export type ListingStatus =
  | "Live"
  | "Draft"
  | "In review"
  | "Hidden"
  | "Paused"
  | "Sold out"
  | "Archived"
  | "Rejected"
  | "Taken down"
  | "Incomplete";

export type HomeStat = {
  label: string;
  value: string;
  note: string;
  /** green: good news; muted: plain fact. */
  tone: "green" | "muted";
};

export type HomeAttention = {
  id: string;
  title: string;
  sub: string;
  timer: string;
  /** Red and filled when it can't wait; amber and outlined otherwise. */
  urgent: boolean;
  action: string;
  href: string;
};

export type HomeListing = {
  id: string;
  imageUrl: string;
  status: ListingStatus;
  title: string;
  meta: string;
  href: string;
};

export type HomeReview = { id: string; name: string; stars: number; when: string; text: string };

export type HomeNextExperience = {
  title: string;
  when: string;
  guests: string;
  /** What the host receives for this session, or null when nothing is booked yet. */
  payout: string | null;
  /** "Meeting at the yellow gate beside Freedom Park", or null when the listing has none. */
  meeting: string | null;
  href: string;
};

/** What the host's Home needs. */
export type HostHomeData = {
  stats: HomeStat[];
  attention: HomeAttention[];
  listings: HomeListing[];
  /** The last six months in the host's main currency; `total` is their sum. */
  earnings: { total: string; currency: string; months: { month: string; amountK: number; label: string }[] };
  next: HomeNextExperience | null;
  reviews: HomeReview[];
};

/** "empty" is a host who has not listed anything yet. */
export type HostHomeState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "empty" }
  | { kind: "full"; data: HostHomeData };
