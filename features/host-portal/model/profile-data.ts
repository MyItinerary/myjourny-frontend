"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { emptyProfile } from "./empty-profile";
import type { GuideProfile, GuideProfileUpdate, GuideVerification, GuideVerificationSubmission, HostProfile, SetupTask } from "./profile.types";
import { SAMPLE_PROFILE } from "./sample-profile";

export const GUIDE_PROFILE_KEY = ["guide", "me"] as const;
export const GUIDE_VERIFICATION_KEY = ["guide", "verification"] as const;

/** The parts of the profile itin doesn't serve yet (setup steps, tax, closing):
 * the host's own name and email with everything else still to do.
 * While the design is reviewed, `?preview=full` shows the design's host. That's
 * off in production builds. */
export function useHostProfile(
  preview: string | null,
  user: { fullName: string | null; email: string | null } | null,
): HostProfile {
  return preview === "full" && process.env.NODE_ENV !== "production" ? SAMPLE_PROFILE : emptyProfile(user);
}

/** The host has sent us an ID to check (or we've already approved them), and it wasn't turned down. */
export function identitySent(verification: GuideVerification | null | undefined): boolean {
  if (!verification || verification.status === "rejected") return false;
  return verification.status === "approved" || !!verification.id_document_number || !!verification.id_document_url;
}

/** The setup steps, ticked off from what itin says the host has done. */
export function setupProgress(
  tasks: SetupTask[],
  done: { verification: GuideVerification | null | undefined; about: string | null | undefined; payoutsConnected: boolean },
): SetupTask[] {
  const byPane: Partial<Record<SetupTask["pane"], boolean>> = {
    verify: identitySent(done.verification),
    public: !!done.about?.trim(),
    payouts: done.payoutsConnected,
  };
  return tasks.map((task) => ({ ...task, done: byPane[task.pane] ?? task.done }));
}

export function useGuideProfile(enabled = true) {
  return useQuery({
    queryKey: GUIDE_PROFILE_KEY,
    queryFn: async () => (await apiClient.get<GuideProfile>("/guide/me")).data,
    enabled,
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

/** itin answers 404 until the host has sent anything; that just means "not submitted". */
function notSubmitted(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 404;
}

/** The host's verification, or null before they've sent one. The sidebar badge
 * and the Verification pane share it. */
export function useGuideVerification(enabled = true) {
  return useQuery({
    queryKey: GUIDE_VERIFICATION_KEY,
    queryFn: async (): Promise<GuideVerification | null> => {
      try {
        return (await apiClient.get<GuideVerification>("/guide/verification")).data;
      } catch (error) {
        if (notSubmitted(error)) return null;
        throw error;
      }
    },
    enabled,
    retry: false,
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

/** Uploads a photo or scan of the host's ID, and returns its link to send with the verification. */
export function useUploadVerificationDocument() {
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      // A 10 MB scan can take a while on a phone connection.
      const { data } = await apiClient.post<{ id_document_url: string }>("/guide/verification/document/upload", form, { timeout: 90_000 });
      return data.id_document_url;
    },
  });
}
