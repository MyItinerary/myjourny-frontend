"use client";

import { HostMessagesView, HostPageHeaderView, useHostMessagesViewModel } from "@/features/host-portal";

export function HostMessagesContent() {
  const vm = useHostMessagesViewModel();
  return (
    <>
      <HostPageHeaderView {...vm.header} />
      <HostMessagesView vm={vm} />
    </>
  );
}
