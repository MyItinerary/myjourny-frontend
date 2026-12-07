import type { HostBooking } from "./bookings.types";
import { shortDate } from "./calendar";
import type { HostEarnings } from "./earnings.types";
import type { HomeAttention, HomeListing, HomeStat, HostHomeData } from "./home.types";
import type { HostListing } from "./listings.types";
import { listingHref } from "./listing-table";
import { formatNaira } from "./money";
import { HOST_PORTAL_BASE } from "./nav";

const CURRENCY = "NGN";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LISTINGS_SHOWN = 3;
const NEEDS_FIXING = new Set(["Draft", "Incomplete", "Rejected", "Taken down"]);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "2026-09" for a UTC timestamp the backend may send without a Z; "" when it can't be read. */
function monthOf(sessionAt: string | null): string {
  if (!sessionAt) return "";
  const utc = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(sessionAt) ? sessionAt : `${sessionAt}Z`;
  const date = new Date(utc);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 7);
}

function shiftMonth(key: string, by: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

const monthName = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1];

/** Earned per month, in Naira, from the ledger's booking lines. */
function earnedByMonth(earnings: HostEarnings | undefined): Map<string, number> {
  const byMonth = new Map<string, number>();
  for (const line of earnings?.bookings ?? []) {
    if (line.currency !== CURRENCY) continue;
    const key = monthOf(line.session_at);
    if (key) byMonth.set(key, (byMonth.get(key) ?? 0) + (Number(line.earned) || 0));
  }
  return byMonth;
}

function attentionFor(listing: HostListing): HomeAttention {
  const href = listingHref(listing, HOST_PORTAL_BASE);
  const stuck = listing.status === "Rejected" || listing.status === "Taken down";
  return {
    id: listing.id,
    title: stuck ? `${listing.title} is ${listing.status.toLowerCase()}` : `${listing.title} isn't finished`,
    sub: listing.note || (stuck ? "Open it to see why and fix it" : "It can't go live until it is finished"),
    timer: stuck ? "Needs a fix" : "To finish",
    urgent: stuck,
    action: stuck ? "Open" : "Finish it",
    href,
  };
}

function listingCard(listing: HostListing): HomeListing {
  return {
    id: listing.id,
    imageUrl: listing.imageUrl,
    status: listing.status,
    title: listing.title,
    meta: [listing.sub, listing.price ? formatNaira(listing.price) : ""].filter(Boolean).join(" · "),
    href: listingHref(listing, HOST_PORTAL_BASE),
  };
}

/** Everything the host's Home shows, from what itin has on their listings, bookings and earnings. `today` is
 * YYYY-MM-DD. Nothing here is invented: with no reviews feed yet there are none, and a stat with nothing behind
 * it says so. */
export function buildHostHome({
  listings,
  bookings,
  earnings,
  today,
}: {
  listings: HostListing[];
  bookings: HostBooking[];
  earnings: HostEarnings | undefined;
  today: string;
}): HostHomeData {
  const upcoming = bookings
    .filter((b) => b.tab === "Upcoming" && (b.sortDate ?? "") >= today)
    .sort((a, b) => (a.sortDate ?? "").localeCompare(b.sortDate ?? ""));
  const tomorrowGuests = bookings.filter((b) => b.tab === "Upcoming" && b.when === "tomorrow").reduce((n, b) => n + b.guests, 0);

  const thisMonth = today.slice(0, 7);
  const lastMonth = shiftMonth(thisMonth, -1);
  const byMonth = earnedByMonth(earnings);
  const earnedNow = byMonth.get(thisMonth) ?? 0;
  const earnedBefore = byMonth.get(lastMonth) ?? 0;
  const totals = earnings?.totals.find((t) => t.currency === CURRENCY);
  const pending = Number(totals?.pending) || 0;
  const paidOut = Number(totals?.paid_out) || 0;

  const rated = listings.map((l) => Number(l.rating)).filter((r) => Number.isFinite(r) && r > 0);
  const rating = rated.length ? (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1) : "-";

  const stats: HomeStat[] = [
    {
      label: "Bookings coming up",
      value: String(upcoming.length),
      note: tomorrowGuests ? `${plural(tomorrowGuests, "guest")} tomorrow` : "Nobody booked for tomorrow",
      tone: "muted",
    },
    {
      label: "Earned this month",
      value: formatNaira(earnedNow),
      note: earnedBefore > 0 ? `${earnedNow >= earnedBefore ? "up from" : "down from"} ${formatNaira(earnedBefore)} in ${monthName(lastMonth)}` : "Nothing earned last month",
      tone: earnedNow > earnedBefore ? "green" : "muted",
    },
    {
      label: "Waiting to be paid",
      value: formatNaira(pending),
      note: paidOut > 0 ? `${formatNaira(paidOut)} paid out so far` : "Nothing paid out yet",
      tone: "muted",
    },
    {
      label: "Your rating",
      value: rating,
      note: rated.length ? `across ${plural(rated.length, "rated experience")}` : "No ratings yet",
      tone: "muted",
    },
  ];

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonth, i - 5));
  const first = upcoming[0];
  const sameSession = first ? upcoming.filter((b) => b.listing === first.listing && b.sortDate === first.sortDate) : [];

  return {
    stats,
    attention: listings.filter((l) => NEEDS_FIXING.has(l.status)).map(attentionFor),
    listings: listings.slice(0, LISTINGS_SHOWN).map(listingCard),
    earnings: {
      total: formatNaira(months.reduce((n, m) => n + (byMonth.get(m) ?? 0), 0)),
      months: months.map((m) => ({ month: monthName(m), amountK: Math.round((byMonth.get(m) ?? 0) / 1000) })),
    },
    next: first
      ? {
          title: first.listing,
          when: first.sortDate ? shortDate(first.sortDate) : first.date,
          guests: plural(sameSession.reduce((n, b) => n + b.guests, 0), "guest"),
          payout: formatNaira(sameSession.reduce((n, b) => n + (b.netValue ?? 0), 0)),
          meeting: "",
          href: `${HOST_PORTAL_BASE}/bookings`,
        }
      : null,
    reviews: [],
  };
}
