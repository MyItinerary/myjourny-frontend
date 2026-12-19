import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { toNotificationItem, unreadLabel } from "../model/host-notifications";
import type { HostNotificationItem } from "../model/host-notifications.types";
import {
  useHostNotifications,
  useHostUnreadCount,
  useMarkAllHostNotificationsRead,
  useMarkHostNotificationRead,
} from "../model/host-notifications-api";
import { isSample } from "../model/listings-data";
import { sampleNotifications } from "../model/sample-notifications";
import { usePreviewMode } from "./use-preview-mode";

export type HostNotificationsViewModel = {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  /** "3", "9+"; null when everything is read. */
  badge: string | null;
  items: HostNotificationItem[];
  loading: boolean;
  failed: boolean;
  onSelect: (item: HostNotificationItem) => void;
  canMarkAll: boolean;
  onMarkAll: () => void;
};

/** The bell in the host rail: unread count, the latest notices, and each one
 * opening the booking, listing, review or earnings page it's about. */
export function useHostNotificationsViewModel(): HostNotificationsViewModel {
  const router = useRouter();
  const sample = isSample(usePreviewMode());
  const [open, setOpen] = useState(false);
  const [sampleRead, setSampleRead] = useState<number[] | "all">([]);

  const list = useHostNotifications(open && !sample);
  const unread = useHostUnreadCount(!sample);
  const markRead = useMarkHostNotificationRead();
  const markAll = useMarkAllHostNotificationsRead();

  const items = useMemo(() => {
    const now = new Date();
    if (sample) {
      return sampleNotifications(now)
        .map((dto) => toNotificationItem(dto, now))
        .map((item) =>
          sampleRead === "all" || sampleRead.includes(item.id) ? { ...item, unread: false } : item,
        );
    }
    return (list.data ?? []).map((dto) => toNotificationItem(dto, now));
  }, [sample, sampleRead, list.data]);

  const unreadCount = sample ? items.filter((item) => item.unread).length : (unread.data ?? 0);

  const onSelect = (item: HostNotificationItem) => {
    setOpen(false);
    if (item.unread) {
      if (sample) setSampleRead((read) => (read === "all" ? read : [...read, item.id]));
      else markRead.mutate(item.id);
    }
    router.push(item.href);
  };

  const onMarkAll = () => {
    if (sample) {
      setSampleRead("all");
      return;
    }
    markAll.mutate(undefined, {
      onError: () => toast.error("Couldn't mark them as read. Try again."),
    });
  };

  return {
    open,
    onToggle: () => setOpen((was) => !was),
    onClose: () => setOpen(false),
    badge: unreadLabel(unreadCount),
    items,
    loading: !sample && list.isPending && open,
    failed: !sample && list.isError,
    onSelect,
    canMarkAll: unreadCount > 0 && !markAll.isPending,
    onMarkAll,
  };
}
