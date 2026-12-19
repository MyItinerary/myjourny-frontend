"use client";

import { HostScanView, useHostScanViewModel } from "@/features/host-portal";

export function HostScanContent() {
  const vm = useHostScanViewModel();
  return <HostScanView vm={vm} />;
}
