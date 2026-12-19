import { Bell, Calendar, CircleAlert, Star, Wallet, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

import type { HostNotificationItem, HostNotificationKind } from "../model/host-notifications.types";
import type { HostNotificationsViewModel } from "../view-model/use-host-notifications-view-model";

const FOCUS_RING =
  "focus-visible:shadow-[inset_0_0_0_1.5px_#F5032D,0_0_0_4px_rgba(245,3,45,0.16)] focus-visible:outline-none";

const ICONS: Record<HostNotificationKind, typeof Bell> = {
  new_booking: Calendar,
  booking_cancelled: X,
  payout_sent: Wallet,
  payout_failed: CircleAlert,
  new_review: Star,
  listing_taken_down: CircleAlert,
};

function NoticeRow({ item, onSelect }: { item: HostNotificationItem; onSelect: (item: HostNotificationItem) => void }) {
  const Icon = item.kind ? ICONS[item.kind] : Bell;
  const alert = item.kind === "payout_failed" || item.kind === "listing_taken_down";
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(item)}
        className={cn(
          "flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#F4F2EE]",
          FOCUS_RING,
        )}
      >
        <span
          className={cn(
            "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
            alert ? "bg-[#FDECEF] text-[#F5032D]" : "bg-[#F4F2EE] text-[#6F6B72]",
          )}
        >
          <Icon aria-hidden className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("block text-[13px] text-[#333134]", item.unread ? "font-semibold" : "font-medium")}>
            {item.title}
          </span>
          {item.body && <span className="mt-0.5 block text-[12.5px] leading-[18px] text-[#6F6B72]">{item.body}</span>}
          <span className="mt-1 block text-[11.5px] text-[#A09DA3]">{item.when}</span>
        </span>
        {item.unread && (
          <span className="mt-2 size-2 shrink-0 rounded-full bg-[#F5032D]">
            <span className="sr-only">Unread</span>
          </span>
        )}
      </button>
    </li>
  );
}

// The bell in the host rail, just under the nav links. It opens the latest
// notices beside the rail; each one opens the page it's about.
export function HostNotificationsView({
  railOpen,
  open,
  onToggle,
  onClose,
  badge,
  items,
  loading,
  failed,
  onSelect,
  canMarkAll,
  onMarkAll,
}: HostNotificationsViewModel & { railOpen: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const label = badge ? `Notifications, ${badge} unread` : "Notifications";

  return (
    <div ref={ref} className={cn("relative mt-0.5", !railOpen && "self-center")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={railOpen ? undefined : label}
        title={railOpen ? undefined : "Notifications"}
        className={cn(
          "relative flex h-[38px] cursor-pointer items-center gap-2.5 rounded-full text-[13.5px] text-[#6F6B72] transition-colors duration-[120ms] hover:bg-[#F4F2EE] active:bg-[#EEECE7]",
          FOCUS_RING,
          open && "bg-[#F4F2EE] text-[#333134]",
          railOpen ? "w-full justify-start px-2.5" : "w-[44px] justify-center px-0",
        )}
      >
        <Bell aria-hidden className="size-5 shrink-0" />
        {railOpen && <span className="whitespace-nowrap">Notifications</span>}
        {railOpen && badge && (
          <span
            aria-label={`${badge} unread`}
            className={cn(
              "ml-auto flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#F5032D] text-[11px] font-medium text-white",
              badge.length > 1 && "px-1.5",
            )}
          >
            {badge}
          </span>
        )}
        {!railOpen && badge && (
          <span aria-hidden className="absolute top-2 right-[9px] size-[9px] rounded-full bg-[#F5032D] shadow-[0_0_0_2px_#FAF9F7]" />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            // Pinned to the bottom of the screen: the bell sits too low in the rail to open downwards.
            "fixed bottom-4 z-50 flex max-h-[min(560px,calc(100dvh-32px))] w-[360px] flex-col rounded-2xl bg-white shadow-[0_0_0_1px_#E7E7E7,0_12px_32px_rgba(28,25,23,0.12)]",
            railOpen ? "left-[252px]" : "left-[84px]",
          )}
        >
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <h2 className="font-heading text-[15px] font-bold text-[#333134]">Notifications</h2>
            <button
              type="button"
              onClick={onMarkAll}
              disabled={!canMarkAll}
              className={cn(
                "cursor-pointer rounded-full px-2 py-1 text-[12.5px] font-medium text-[#F5032D] hover:bg-[#FDECEF] disabled:cursor-default disabled:text-[#A09DA3] disabled:hover:bg-transparent",
                FOCUS_RING,
              )}
            >
              Mark all as read
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
            {loading ? (
              <ul aria-label="Loading notifications" className="flex flex-col gap-2 px-3 py-2">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="h-12 animate-pulse rounded-xl bg-[#F4F4F4]" />
                ))}
              </ul>
            ) : failed ? (
              <p className="px-3 py-6 text-center text-[13px] text-[#6F6B72]">We couldn&apos;t load your notifications. Try again in a moment.</p>
            ) : items.length === 0 ? (
              <p className="px-3 py-6 text-center text-[13px] text-[#6F6B72]">
                Nothing yet. New bookings, payouts and reviews show up here.
              </p>
            ) : (
              <ul className="flex flex-col">
                {items.map((item) => (
                  <NoticeRow key={item.id} item={item} onSelect={onSelect} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
