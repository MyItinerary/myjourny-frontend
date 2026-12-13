import type { GuestType, PriceRule, PricingUnit, QuoteLine, QuoteSaving } from "./booking.types";
import { parseDateKey } from "./sessions";

// Stand-ins until itin serves the per-experience values (booking card spec):
/** The cutoff for listings without a structured policy yet (`free_cancellation_hours`). */
export const CANCEL_CUTOFF_HOURS = 24;
/** A session with this many seats or fewer shows "N left". Becomes `low_stock_threshold`. */
export const FEW_SEATS_LEFT = 5;

export type CancellationTerms = {
  /** The booking card's line, e.g. "Full refund if you cancel before Fri 4 December, 9:00am." */
  body: string;
  /** The checkout summary's line, e.g. "Full refund until Fri 4 December, 9:00am". */
  short: string;
};

/** "Fri 4 December, 9:00am" in the experience's zone. */
function cutoffLabel(date: Date, timeZone?: string): string {
  const day = date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", timeZone });
  const time = date
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone })
    .replace(/\s/g, "")
    .toLowerCase();
  return `${day}, ${time}`;
}

/** What the guest is told about cancelling, from the experience's structured
 * policy and the session they picked. Refunds are still actioned by an admin;
 * this is the promise the page makes. Without a policy, the 24-hour default. */
export function cancellationTerms({
  refundPolicy,
  freeCancellationHours,
  sessionStartsAt,
  timeZone,
  now = new Date(),
}: {
  refundPolicy?: string | null;
  freeCancellationHours?: number | null;
  sessionStartsAt?: string | null;
  timeZone?: string;
  now?: Date;
}): CancellationTerms {
  if (refundPolicy === "full_refund_until" && freeCancellationHours != null) {
    if (!sessionStartsAt) {
      return {
        body: `Full refund if you cancel up to ${freeCancellationHours} hours before.`,
        short: `Up to ${freeCancellationHours} hours before, full refund`,
      };
    }
    const cutoff = new Date(new Date(sessionStartsAt).getTime() - freeCancellationHours * 3_600_000);
    if (cutoff.getTime() <= now.getTime()) {
      return {
        body: "The free cancellation window for this session has passed, so there's no refund if you cancel.",
        short: "No refund: the free cancellation window has passed",
      };
    }
    const label = cutoffLabel(cutoff, timeZone);
    return { body: `Full refund if you cancel before ${label}.`, short: `Full refund until ${label}` };
  }
  if (refundPolicy === "non_refundable") {
    return { body: "Non-refundable: there's no refund if you cancel.", short: "Non-refundable" };
  }
  if (refundPolicy === "custom") {
    return { body: "The guide sets the cancellation terms. See the details.", short: "See the guide's cancellation terms" };
  }
  return {
    body: `You can only cancel up to ${CANCEL_CUTOFF_HOURS} hours before the experience.`,
    short: `Up to ${CANCEL_CUTOFF_HOURS} hours before, full refund`,
  };
}

/** "₦16,000": whole naira without decimals, "₦16,000.50" when there are kobo. */
export function shortPrice(amount: number, currency: string): string {
  const digits = Number.isInteger(amount) ? 0 : 2;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amount);
}

/** A price people pay: "Free" when it is nothing. Not for discounts, fees or refunds. */
export const shortPriceOrFree = (amount: number, currency: string) => (amount === 0 ? "Free" : shortPrice(amount, currency));

export const UNIT_WORDS: Record<PricingUnit, string> = {
  per_person: "per person",
  per_booking: "per group",
  per_day: "per person, per day",
};

const day = (key: string, month: "long" | "short" = "long") =>
  parseDateKey(key).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month });

/** "Sat 12 September", or "Fri 11 to Sun 13 September" over several days. */
export function dateFieldLabel(startKey: string, endKey?: string | null): string {
  if (!endKey || endKey === startKey) return day(startKey);
  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  const sameMonth = start.getMonth() === end.getMonth();
  const head = start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", ...(sameMonth ? {} : { month: "long" }) });
  return `${head} to ${day(endKey)}`;
}

/** "Sat 12 Sept", for the urgency line. */
export const weekdayDay = (key: string) => day(key, "short");

/** "12 Sept", for notices and the jump button. */
export const shortDay = (key: string) => parseDateKey(key).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/** At five spots or fewer, name the slot; the last spot reads heavier. */
export function urgencyFor(seatsLeft: number | null, timeLabel: string, dayLabel: string) {
  if (seatsLeft === null || seatsLeft > FEW_SEATS_LEFT || seatsLeft < 1) return null;
  return seatsLeft === 1
    ? { level: "one" as const, text: `Last spot at ${timeLabel} on ${dayLabel}` }
    : { level: "few" as const, text: `${seatsLeft} spots left at ${timeLabel} on ${dayLabel}` };
}

export type DayState = "open" | "few" | "soldout" | "off";

export type BreakdownRow = { key: string; label: string; amount: string };

/** The few rows above the total: each ticket and add-on once there are add-ons, then a "Group saving" or
 * "Promo saving" row. An early-bird price is shown struck through in the headline, so it has no row, and
 * a plain booking with nothing extra has none at all: the total says it. */
export function breakdownRows(lines: QuoteLine[], savings: QuoteSaving[] | undefined, currency: string): BreakdownRow[] {
  const priced = lines.filter((line) => line.kind === "ticket" || line.kind === "addon");
  const withAddons = lines.some((line) => line.kind === "addon");
  const items = withAddons
    ? priced.map((line, i) => ({
        key: `${line.kind}-${i}`,
        label: line.label + (line.quantity > 1 ? ` × ${line.quantity}` : ""),
        amount: shortPriceOrFree(Number(line.amount), currency),
      }))
    : [];
  const saved = (savings ?? [])
    .filter((saving) => saving.kind !== "early_bird")
    .map((saving, i) => ({
      key: `saving-${i}`,
      label: saving.kind === "group" ? "Group saving" : "Promo saving",
      amount: shortPrice(Number(saving.amount), currency),
    }));
  // Older servers don't list savings; their discount lines say it.
  const older =
    savings === undefined
      ? lines
          .filter((line) => line.kind === "discount")
          .map((line, i) => ({ key: `discount-${i}`, label: "Discount", amount: shortPrice(Math.abs(Number(line.amount)), currency) }))
      : [];
  return [...items, ...saved, ...older];
}

/** With a group discount alone on one ticket type, the per-person price after it, the list price to strike through,
 * and the pill that says why: "Group of 4+". Null otherwise. */
export function groupHeadline(
  lines: QuoteLine[],
  savings: QuoteSaving[] | undefined,
  rules: PriceRule[],
  currency: string,
): { amount: string; was: string; pill: string } | null {
  const tickets = lines.filter((line) => line.kind === "ticket");
  const kinds = (savings ?? []).map((saving) => saving.kind);
  const group = (savings ?? []).find((saving) => saving.kind === "group");
  if (tickets.length !== 1 || !group || kinds.some((kind) => kind !== "group") || tickets[0].quantity < 1) return null;
  const [ticket] = tickets;
  const min = rules.find((rule) => rule.kind === "group")?.min_guests;
  return {
    amount: shortPrice((Number(ticket.amount) - Number(group.amount)) / ticket.quantity, currency),
    was: shortPrice(Number(ticket.unit_amount), currency),
    pill: min ? `Group of ${min}+` : "Group discount",
  };
}

const GUEST_WORDS: Partial<Record<GuestType, [string, string]>> = {
  adult: ["adult", "adults"],
  child: ["child", "children"],
  student: ["student", "students"],
};

/** "1 adult, 2 children" from the tickets picked. Tickets the host hasn't
 * typed keep their own label ("2 Standard"). Null when there's nothing to say
 * beyond a guest count (several untyped tickets). */
export function guestSummary(
  items: { experience_price_id: string; quantity: number }[],
  tickets: { id: string; label: string; guest_type?: GuestType | null }[],
): string | null {
  const counts = new Map<string, number>();
  const words = new Map<string, [string, string]>();
  for (const item of items) {
    if (item.quantity <= 0) continue;
    const ticket = tickets.find((t) => t.id === item.experience_price_id);
    const typed = ticket?.guest_type ? GUEST_WORDS[ticket.guest_type] : undefined;
    const key = typed ? `type:${ticket?.guest_type}` : `label:${ticket?.label ?? "ticket"}`;
    words.set(key, typed ?? [ticket?.label ?? "ticket", ticket?.label ?? "tickets"]);
    counts.set(key, (counts.get(key) ?? 0) + item.quantity);
  }
  if (counts.size === 0) return null;
  const typedKeys = [...counts.keys()].filter((k) => k.startsWith("type:"));
  if (typedKeys.length === 0 && counts.size > 1) return null;
  const order = ["type:adult", "type:child", "type:student"];
  const keys = [...counts.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? order.length : ia) - (ib === -1 ? order.length : ib);
  });
  return keys
    .map((key) => {
      const n = counts.get(key) ?? 0;
      const [one, many] = words.get(key) ?? ["ticket", "tickets"];
      return `${n} ${n === 1 ? one : many}`;
    })
    .join(", ");
}

/** Who can come, from the host's age policy; null when anyone can. */
export function ageRule(agePolicy?: string | null, minAge?: number | null): string | null {
  switch (agePolicy) {
    case "adults_only":
      return "Adults only. Children can't come on this experience.";
    case "adult_required_under":
      return minAge
        ? `Under ${minAge}s must come with an adult, so book at least one adult ticket.`
        : "Children must come with an adult, so book at least one adult ticket.";
    case "minimum_age":
      return minAge ? `Every guest must be ${minAge} or older.` : null;
    default:
      return null;
  }
}
