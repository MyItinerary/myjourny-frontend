import { usePathname, useRouter } from "next/navigation";

import { useLogout } from "@/lib/queries/auth";

import { useMessageThreads, useMessagesSocket } from "@/features/booking-messages";
import { useSession } from "@/lib/auth/session-store";

import type { HostNavKey, HostVerification } from "../model/host-portal.types";
import { useHostSidebarData } from "../model/host-sidebar-data";
import { activeNavKey, countLabel, HOST_NAV_ITEMS, type HostNavItem } from "../model/nav";
import { useRailOpen } from "../model/rail-store";
import { usePreviewMode } from "./use-preview-mode";

export type HostStatusTone = "green" | "amber" | "red";

export type HostStatus = {
  label: string;
  tone: HostStatusTone;
  glyph: "seal" | "clock" | "alert";
  /** Collapsed, the text is hidden, so these show it as a dot on the avatar. */
  dotOnAvatar: boolean;
};

const STATUS: Record<HostVerification, HostStatus> = {
  verified: { label: "Verified guide", tone: "green", glyph: "seal", dotOnAvatar: false },
  business: { label: "Registered business", tone: "green", glyph: "seal", dotOnAvatar: false },
  review: { label: "Under review", tone: "amber", glyph: "clock", dotOnAvatar: true },
  info: { label: "More info needed", tone: "red", glyph: "alert", dotOnAvatar: true },
};

export type HostSidebarItem = HostNavItem & {
  active: boolean;
  /** "2", "99+"; null when there's nothing waiting. */
  badge: string | null;
};

export type HostSidebarViewModel = {
  open: boolean;
  onToggle: () => void;
  /** Signs the host out and goes to the login page. */
  onLogout: () => void;
  loggingOut: boolean;
  items: HostSidebarItem[];
  host: {
    name: string;
    photoUrl: string | null;
    initials: string;
    status: HostStatus | null;
    loading: boolean;
  };
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("") || "H";

export function useHostSidebarViewModel(): HostSidebarViewModel {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const [open, onToggle] = useRailOpen();
  const { counts, host } = useHostSidebarData(usePreviewMode());
  // The rail is on every host page, so it keeps the messages socket open and
  // the Messages count current.
  const signedIn = !!useSession().user;
  useMessagesSocket(signedIn);
  const unreadMessages = useMessageThreads("host", signedIn, 1).data?.unread ?? 0;

  const active = activeNavKey(pathname);
  const badges: Partial<Record<HostNavKey, string | null>> = {
    listings: countLabel(counts.listings),
    bookings: countLabel(counts.bookings),
    messages: countLabel(unreadMessages),
  };

  return {
    open,
    onToggle,
    // Awaited, not a mutate callback: signing out unmounts this rail, which would drop the callback.
    onLogout: () => void logout.mutateAsync().then(() => router.push("/login")),
    loggingOut: logout.isPending,
    items: HOST_NAV_ITEMS.map((item) => ({ ...item, active: item.key === active, badge: badges[item.key] ?? null })),
    host: {
      name: host.name,
      photoUrl: host.photoUrl,
      initials: initialsOf(host.name),
      status: host.verification ? STATUS[host.verification] : null,
      loading: host.loading,
    },
  };
}
