/** How a ticket is charged, as itin stores it. */
export type TicketUnit = "per_person" | "per_booking" | "per_day";
export type AddonUnit = "per_booking" | "per_person";
export type GuestType = "adult" | "child" | "student" | "other";

/** A ticket type the host sells, as typed in the builder. `id` is itin's, once it has one. */
export type DraftTicket = {
  /** Stays the same while the host edits, so a discount can name its ticket. */
  key: string;
  id: string | null;
  label: string;
  amount: string;
  unit: TicketUnit;
  guest: GuestType | "";
};

export type DraftAddon = {
  key: string;
  id: string | null;
  label: string;
  amount: string;
  unit: AddonUnit;
};

/** A discount a host can set. A group discount takes a percentage off every ticket once enough
 * guests book. A day-of-week rate replaces one ticket's price on the days picked. */
export type DraftDiscount = {
  key: string;
  id: string | null;
  kind: "group" | "day_of_week";
  /** Which ticket a day-of-week rate is for. A group discount covers every ticket. */
  ticketKey: string;
  minGuests: string;
  percentOff: string;
  /** 0 is Monday, 6 is Sunday, as itin counts them. */
  days: number[];
  amount: string;
};

export type DraftPricing = {
  tickets: DraftTicket[];
  addons: DraftAddon[];
  discounts: DraftDiscount[];
};

/** What `GET /experiences/{id}/pricing` returns for each part. */
export type ApiTicket = {
  id: string;
  label: string;
  amount: string | number;
  pricing_unit: TicketUnit;
  guest_type?: GuestType | null;
  is_active?: boolean;
};

export type ApiAddon = {
  id: string;
  label: string;
  amount: string | number;
  pricing_unit: AddonUnit;
  is_active?: boolean;
};

export type ApiRule = {
  id: string;
  kind: "early_bird" | "day_of_week" | "group";
  experience_price_id?: string | null;
  unit_amount?: string | number | null;
  percent_off?: string | number | null;
  days_of_week?: number[] | null;
  min_guests?: number | null;
  is_active?: boolean;
};

export type ApiPricing = { prices: ApiTicket[]; addons: ApiAddon[]; rules: ApiRule[] };

/** The pricing parts `POST /experiences/` takes with a new listing. A rule names its ticket by position. */
export type NewPricing = {
  prices: { label: string; amount: number; pricing_unit: TicketUnit; guest_type: GuestType | null }[];
  addons: { label: string; amount: number; pricing_unit: AddonUnit }[];
  price_rules: {
    kind: "group" | "day_of_week";
    ticket_index?: number;
    unit_amount?: number;
    percent_off?: number;
    days_of_week?: number[];
    min_guests?: number;
  }[];
};

/** One call to make to change a saved listing's pricing. */
export type PricingChange =
  /** `ticketKey`: the draft ticket a day-of-week rate is for, whose id is known once it has been created. */
  | { op: "create"; part: "prices" | "addons" | "price-rules"; key: string; body: Record<string, unknown>; ticketKey?: string }
  | { op: "update"; part: "prices" | "addons" | "price-rules"; id: string; body: Record<string, unknown> }
  /** Removes it, or archives it when bookings still point at it. */
  | { op: "remove"; part: "prices" | "addons" | "price-rules"; id: string };
