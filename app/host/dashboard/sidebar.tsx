"use client";

import {
  HostNotificationsView,
  HostSidebarView,
  useHostNotificationsViewModel,
  useHostSidebarViewModel,
} from "@/features/host-portal";

export function HostSidebar() {
  const vm = useHostSidebarViewModel();
  const notifications = useHostNotificationsViewModel();
  return <HostSidebarView {...vm} notifications={<HostNotificationsView {...notifications} railOpen={vm.open} />} />;
}
