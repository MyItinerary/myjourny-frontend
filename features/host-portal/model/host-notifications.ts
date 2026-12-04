import { ago } from "./guide-reviews";
import type { HostNotificationDto, HostNotificationItem, HostNotificationKind } from "./host-notifications.types";
import { HOST_PORTAL_BASE } from "./nav";

const KINDS: HostNotificationKind[] = [
  "new_booking",
  "booking_cancelled",
  "payout_sent",
  "payout_failed",
  "new_review",
  "listing_taken_down",
];

const MINUTE = 60_000;

/** "just now", "5 min ago", "3 hr ago", then the day-level wording reviews use. */
export function noticeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / MINUTE));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  return ago(iso, now);
}

/** Only a host dashboard path is followed; anything else opens the dashboard. */
export function safeHostLink(link: string | undefined): string {
  if (!link || !link.startsWith(`${HOST_PORTAL_BASE}`) || link.startsWith("//")) return HOST_PORTAL_BASE;
  const rest = link.slice(HOST_PORTAL_BASE.length);
  return rest === "" || rest.startsWith("/") || rest.startsWith("?") ? link : HOST_PORTAL_BASE;
}

export function toNotificationItem(dto: HostNotificationDto, now: Date): HostNotificationItem {
  const kind = dto.meta_info?.kind;
  return {
    id: dto.id,
    kind: KINDS.includes(kind as HostNotificationKind) ? (kind as HostNotificationKind) : null,
    title: dto.title,
    body: dto.body ?? "",
    when: noticeAgo(dto.created_at, now),
    unread: !dto.read_at,
    href: safeHostLink(dto.meta_info?.link),
  };
}

/** "3", "9+"; null when everything is read. */
export const unreadLabel = (count: number): string | null => (count <= 0 ? null : count > 9 ? "9+" : String(count));
