import { useSession } from "@/lib/auth/session-store";

import { useGuideExperiences } from "./guide-listings-api";
import { durationLabel, listingStatusOf, missingLine } from "./guide-listings";
import { useGuideDashboard } from "./guide-dashboard";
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

function actionSubtitle(action: GuideDashboardAction): string {
  const details = action.missing_details.length ? ` Still needs ${missingLine(action.missing_details)}.` : "";
  return `${action.message ?? "Take a look at this item."}${details}`;
}

function toAttention(action: GuideDashboardAction) {
  const session = action.type === "session_starting_soon";
  const listingTakenDown = action.type === "listing_taken_down";
  return {
    id: `${action.type}-${action.experience_id ?? action.starts_at ?? action.title}`,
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

export function toHostHomeData(dashboard: GuideDashboard, experiences: GuideExperience[]): HostHomeData {
  const earnings = dashboard.earnings.map((item) => ({
    currency: item.currency,
    earned: amountLabel(item.currency, item.earned),
    pending: amountLabel(item.currency, item.pending),
    paidOut: amountLabel(item.currency, item.paid_out),
  }));
  const nextSession = dashboard.upcoming_sessions[0];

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
    listings: experiences.slice(0, 3).map(toHomeListing),
    earnings,
    next: nextSession
      ? {
          title: nextSession.title,
          when: sessionDate(nextSession),
          guests: `${nextSession.guest_count} ${nextSession.guest_count === 1 ? "guest" : "guests"}`,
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

  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? null;
  if (showPreview) return { state: { kind: "full", data: SAMPLE_HOME }, firstName };
  if (dashboard.isPending || experiences.isPending) return { state: { kind: "loading" }, firstName };
  if (dashboard.isError || experiences.isError || !dashboard.data || !experiences.data) {
    return { state: { kind: "error" }, firstName };
  }
  if (dashboard.data.counts.listings.total === 0) return { state: { kind: "empty" }, firstName };

  return { state: { kind: "full", data: toHostHomeData(dashboard.data, experiences.data) }, firstName };
}
