"use client";

import { HostPayoutOnboardingView, type StripeLanding, useHostPayoutOnboardingViewModel } from "@/features/host-portal";

export function GuidePayoutOnboardingContent({ landing }: { landing: StripeLanding }) {
  const vm = useHostPayoutOnboardingViewModel(landing);
  return <HostPayoutOnboardingView vm={vm} />;
}
