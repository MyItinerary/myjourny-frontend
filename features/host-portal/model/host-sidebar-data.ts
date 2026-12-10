import { useSession } from "@/lib/auth/session-store";

import { useGuideDashboard } from "./guide-dashboard";
import type { HostSidebarData, HostVerification } from "./host-portal.types";
import { isSample } from "./listings-data";
import { useGuideVerification } from "./profile-data";
import type { GuideVerification } from "./profile.types";

function hostVerificationOf(verification: GuideVerification | null | undefined): HostVerification | null {
  if (!verification) return null;
  if (verification.status === "approved") {
    return verification.applicant_type === "business" ? "business" : "verified";
  }
  if (verification.status === "pending") return "review";
  if (verification.status === "rejected") return "info";
  return null;
}

export function useHostSidebarData(preview: string | null): HostSidebarData {
  const { user, hydrated } = useSession();
  const live = hydrated && !isSample(preview);
  const dashboard = useGuideDashboard(live);
  const verification = useGuideVerification(live);

  return {
    counts: {
      listings: dashboard.data?.counts.listings.total ?? 0,
      bookings: dashboard.data?.counts.bookings.upcoming ?? 0,
    },
    host: {
      name: user?.fullName?.trim() || user?.email || "Your account",
      photoUrl: user?.avatarUrl ?? null,
      verification: hostVerificationOf(verification.data),
      loading: !hydrated || (live && (dashboard.isPending || verification.isPending)),
    },
  };
}
