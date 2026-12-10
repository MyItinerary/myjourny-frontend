import { useSession } from "@/lib/auth/session-store";

import { useGuideExperiences } from "./guide-listings-api";
import { durationLabel, listingStatusOf, missingLine } from "./guide-listings";
import { type GuideEarningLine, useGuideDashboard, useGuideEarningLines } from "./guide-dashboard";
import type { GuideDashboard, GuideDashboardAction, GuideDashboardSession } from "./guide-dashboard.types";
import type { GuideExperience } from "./guide-listings.types";
import type { HostHomeData, HostHomeState } from "./home.types";
import { SAMPLE_HOME } from "./sample-home";
import { HOST_PORTAL_BASE } from "./nav";

function amountLabel(currency: string, value: string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return `${currency} ${value}`;

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
  }
}

function amountsLabel(earnings: GuideDashboard["earnings"], key: "earned" | "pending"): string {
  const amounts = earnings.map((item) => amountLabel(item.currency, item[key]));
  return amounts.length ? amounts.join(" · ") : "—";
}

function backendDate(value: string): Date {
  // The API serializes naive UTC datetimes without a trailing Z.
  return new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`);
}

function sessionDate(session: GuideDashboardSession): string {
  const date = backendDate(session.starts_at);
  if (Number.isNaN(date.getTime())) return "Time to be confirmed";

  const options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(session.timezone ? { timeZone: session.timezone } : {}),
  };
  try {
    const formatted = new Intl.DateTimeFormat("en-NG", options).format(date);
    return session.timezone ? `${formatted} · ${session.timezone}` : formatted;
  } catch {
    return new Intl.DateTimeFormat("en-NG", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The six months up to `now`, with what the host earned from sessions in each,
 * in the currency they earned most in. */
export function earningsByMonth(lines: GuideEarningLine[], now: Date): HostHomeData["earnings"] {
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { key: `${date.getFullYear()}-${date.getMonth()}`, month: MONTHS[date.getMonth()], amount: 0 };
  });
  const inWindow = (line: GuideEarningLine) => {
    if (!line.session_at) return false;
    const at = backendDate(line.session_at);
    return months.some((m) => m.key === `${at.getFullYear()}-${at.getMonth()}`);
  };
  // Pick the currency from the months on the chart, so old earnings in another currency don't empty it.
  const mainCurrency = (from: GuideEarningLine[]) => {
    const byCurrency = new Map<string, number>();
    for (const line of from) byCurrency.set(line.currency, (byCurrency.get(line.currency) ?? 0) + Number(line.earned || 0));
    return [...byCurrency.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const currency = mainCurrency(lines.filter(inWindow)) ?? mainCurrency(lines) ?? "NGN";

  for (const line of lines) {
    if (line.currency !== currency || !line.session_at) continue;
    const at = backendDate(line.session_at);
    const slot = months.find((m) => m.key === `${at.getFullYear()}-${at.getMonth()}`);
    if (slot) slot.amount += Number(line.earned || 0);
  }
  const total = months.reduce((sum, m) => sum + m.amount, 0);
  return {
    total: amountLabel(currency, String(total)),
    currency,
    // amountK stays unrounded so a month under 1,000 still gets a bar.
    months: months.map((m) => ({ month: m.month, amountK: m.amount / 1000, label: barLabel(currency, m.amount) })),
  };
}

function barLabel(currency: string, amount: number): string {
  const symbol = currencySymbol(currency);
  if (amount < 1000) return `${symbol}${Math.round(amount)}`;
  return `${symbol}${(amount / 1000).toLocaleString("en-NG", { maximumFractionDigits: 1 })}k`;
}

function currencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat("en-NG", { style: "currency", currency }).formatToParts(0);
    return parts.find((p) => p.type === "currency")?.value ?? `${currency} `;
  } catch {
    return `${currency} `;
  }
}

/** What the host earns from the bookings on one session. */
function sessionPayout(session: GuideDashboardSession, lines: GuideEarningLine[]): string | null {
  // /guide/earnings dates a booking by its end time when it has one, and by its start otherwise.
  const times = [session.starts_at, session.ends_at].filter((t): t is string => !!t).map((t) => backendDate(t).getTime());
  const here = lines.filter(
    (l) => l.session_at && times.includes(backendDate(l.session_at).getTime()) && l.experience_title === session.title,
  );
  if (!here.length) return null;
  return amountLabel(here[0].currency, String(here.reduce((sum, l) => sum + Number(l.earned || 0), 0)));
}

function actionSubtitle(action: GuideDashboardAction): string {
  const details = action.missing_details.length ? ` Still needs ${missingLine(action.missing_details)}.` : "";
  return `${action.message ?? "Take a look at this item."}${details}`;
}

function toAttention(action: GuideDashboardAction) {
  const session = action.type === "session_starting_soon";
  const listingTakenDown = action.type === "listing_taken_down";
  return {
    // One listing can have several sessions starting soon, so the time is part of the id.
    id: [action.type, action.experience_id, action.starts_at].filter(Boolean).join("-") || `${action.type}-${action.title}`,
    title: action.experience_title ? `${action.experience_title}: ${action.title}` : action.title,
    sub: actionSubtitle(action),
    timer: session ? "Within 24 hours" : listingTakenDown ? "Fix now" : "Complete listing",
    urgent: session || listingTakenDown,
    action: session ? "View bookings" : "Fix listing",
    href: session
      ? `${HOST_PORTAL_BASE}/bookings`
      : action.experience_id
        ? `${HOST_PORTAL_BASE}/listings/${action.experience_id}`
        : `${HOST_PORTAL_BASE}/listings`,
  };
}

function toHomeListing(experience: GuideExperience) {
  const meta = [experience.city, durationLabel(experience.duration_minutes)].filter(Boolean).join(" · ");
  return {
    id: experience.id,
    imageUrl: experience.cover_image_url || "/images/home/cities/lagos.jpg",
    status: listingStatusOf(experience),
    title: experience.title,
    meta: meta || "Details coming soon",
    href: `${HOST_PORTAL_BASE}/listings/${experience.id}`,
  };
}

function toHomeReview(review: GuideDashboard["reviews"]["recent"][number]) {
  const date = backendDate(review.created_at);
  const when = Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(date);
  return {
    id: review.id,
    name: review.author_name,
    stars: review.rating,
    when,
    text: review.comment?.trim() || "No written comment.",
  };
}

export function toHostHomeData(
  dashboard: GuideDashboard,
  experiences: GuideExperience[],
  lines: GuideEarningLine[] = [],
  now: Date = new Date(),
): HostHomeData {
  const nextSession = dashboard.upcoming_sessions[0];
  const nextListing = nextSession ? experiences.find((e) => e.id === nextSession.experience_id) : undefined;
  const landmark = nextListing?.meeting_landmark?.trim();

  return {
    stats: [
      {
        label: "Bookings coming up",
        value: String(dashboard.counts.bookings.upcoming),
        note: "in the next seven days",
        tone: "muted",
      },
      {
        label: "Earned",
        value: amountsLabel(dashboard.earnings, "earned"),
        note: "across recorded bookings",
        tone: "green",
      },
      {
        label: "Waiting to be paid",
        value: amountsLabel(dashboard.earnings, "pending"),
        note: "pending payouts",
        tone: "muted",
      },
      {
        label: "Your rating",
        value: dashboard.reviews.average_rating?.toFixed(1) ?? "—",
        note: `from ${dashboard.reviews.rating_count} ${dashboard.reviews.rating_count === 1 ? "guest" : "guests"}`,
        tone: "muted",
      },
    ],
    attention: dashboard.needs_you.map(toAttention),
    // Archived listings are not counted on the dashboard, so they stay off Home too.
    listings: experiences.filter((e) => !e.archived_at).slice(0, 3).map(toHomeListing),
    earnings: earningsByMonth(lines, now),
    next: nextSession
      ? {
          title: nextSession.title,
          when: sessionDate(nextSession),
          guests: `${nextSession.guest_count} ${nextSession.guest_count === 1 ? "guest" : "guests"}`,
          payout: sessionPayout(nextSession, lines),
          meeting: landmark ? `Meeting at ${landmark}` : null,
          href: `${HOST_PORTAL_BASE}/bookings`,
        }
      : null,
    reviews: dashboard.reviews.recent.map(toHomeReview),
  };
}

export function useHostHome(preview: string | null): { state: HostHomeState; firstName: string | null } {
  const { user, hydrated } = useSession();
  const showPreview = preview === "full" && process.env.NODE_ENV !== "production";
  const dashboard = useGuideDashboard(hydrated && !showPreview);
  const experiences = useGuideExperiences(hydrated && !showPreview);
  // The chart and payout are extras: the home still shows if earnings fail to load.
  const earningLines = useGuideEarningLines(hydrated && !showPreview);

  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? null;
  if (showPreview) return { state: { kind: "full", data: SAMPLE_HOME }, firstName };
  if (dashboard.isPending || experiences.isPending) return { state: { kind: "loading" }, firstName };
  if (dashboard.isError || experiences.isError || !dashboard.data || !experiences.data) {
    return { state: { kind: "error" }, firstName };
  }
  if (dashboard.data.counts.listings.total === 0) return { state: { kind: "empty" }, firstName };

  return { state: { kind: "full", data: toHostHomeData(dashboard.data, experiences.data, earningLines.data ?? []) }, firstName };
}
