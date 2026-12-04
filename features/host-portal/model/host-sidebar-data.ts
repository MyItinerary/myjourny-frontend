import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/auth/session-store";

import { useGuideDashboard } from "./guide-dashboard";
import type { GuideVerification } from "./guide-dashboard.types";
import type { HostSidebarData, HostVerification } from "./host-portal.types";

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

export function useHostSidebarData(): HostSidebarData {
  const { user, hydrated } = useSession();
  const dashboard = useGuideDashboard(hydrated);
  const verification = useGuideVerification(hydrated);

  return {
    counts: {
      listings: dashboard.data?.counts.listings.total ?? 0,
      bookings: dashboard.data?.counts.bookings.upcoming ?? 0,
    },
    host: {
      name: user?.fullName?.trim() || user?.email || "Your account",
      photoUrl: user?.avatarUrl ?? null,
      verification: hostVerificationOf(verification.data),
      loading: !hydrated || dashboard.isPending || verification.isPending,
    },
  };
}
