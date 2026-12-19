"use client";

import { HostPageHeaderView, HostReviewsView, useHostReviewsViewModel } from "@/features/host-portal";

export function HostReviewsContent() {
  const vm = useHostReviewsViewModel();
  return (
    <>
      <HostPageHeaderView {...vm.header} />
      <HostReviewsView vm={vm} />
    </>
  );
}
