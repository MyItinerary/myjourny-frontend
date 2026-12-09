import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/auth/session-store";

import { useGuideDashboard } from "./guide-dashboard";
import type { GuideVerification } from "./guide-dashboard.types";
import type { HostSidebarData, HostVerification } from "./host-portal.types";
import { isSample } from "./listings-data";

const VERIFICATION_KEY = ["guide", "verification"] as const;

function hostVerificationOf(verification: GuideVerification | undefined): HostVerification | null {
  if (!verification) return null;
  if (verification.status === "approved") {
    return verification.applicant_type === "business" ? "business" : "verified";
  }
  if (verification.status === "pending") return "review";
  if (verification.status === "rejected") return "info";
  return null;
}

function useGuideVerification(enabled: boolean) {
  return useQuery({
    queryKey: VERIFICATION_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<GuideVerification>("/guide/verification");
      return { status: data.status, applicant_type: data.applicant_type };
    },
    enabled,
    retry: false,
  });
}

/** The rail's counts and host badge. In the design preview (`?preview=full`)
 * it asks itin for nothing, so a signed-out reviewer doesn't see it loading forever. */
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
