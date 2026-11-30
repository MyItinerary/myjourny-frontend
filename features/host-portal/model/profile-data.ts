"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { useSession } from "@/lib/auth/session-store";

import type { GuideProfile, GuideProfileUpdate, GuideVerification, GuideVerificationSubmission } from "./profile.types";

export const GUIDE_PROFILE_KEY = ["guide", "me"] as const;
export const GUIDE_VERIFICATION_KEY = ["guide", "verification"] as const;

export function useGuideProfile() {
  const { user } = useSession();
  return useQuery({
    queryKey: GUIDE_PROFILE_KEY,
    queryFn: async () => (await apiClient.get<GuideProfile>("/guide/me")).data,
    enabled: !!user,
  });
}

export function useUpdateGuideProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: GuideProfileUpdate) =>
      (await apiClient.put<GuideProfile>("/guide/me", change)).data,
    onSuccess: (profile) => queryClient.setQueryData(GUIDE_PROFILE_KEY, profile),
  });
}

function isNoVerificationFound(error: unknown): boolean {
  const response = (error as { response?: { status?: number; data?: { detail?: unknown } } })?.response;
  return response?.status === 404 && response.data?.detail === "No verification details found";
}

export function useGuideVerification() {
  const { user } = useSession();
  return useQuery({
    queryKey: GUIDE_VERIFICATION_KEY,
    queryFn: async () => {
      try {
        return (await apiClient.get<GuideVerification>("/guide/verification")).data;
      } catch (error) {
        if (isNoVerificationFound(error)) return null;
        throw error;
      }
    },
    enabled: !!user,
  });
}

export function useSubmitGuideVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (submission: GuideVerificationSubmission) =>
      (await apiClient.post<GuideVerification>("/guide/verification", submission)).data,
    onSuccess: (verification) => queryClient.setQueryData(GUIDE_VERIFICATION_KEY, verification),
  });
}
