import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import {
  type MessageThreadViewModel,
  type ThreadItem,
  toThreadItem,
  useMessageThreads,
  useMessageThreadViewModel,
} from "@/features/booking-messages";

import { isSample } from "../model/listings-data";
import { HOST_PORTAL_BASE } from "../model/nav";
import type { HostPageHeader } from "./use-host-home-view-model";
import { usePreviewMode } from "./use-preview-mode";

const MESSAGES_PATH = `${HOST_PORTAL_BASE}/messages`;

export type HostMessagesViewModel = {
  header: HostPageHeader;
  threads: ThreadItem[];
  loading: boolean;
  failed: boolean;
  emptyText: string;
  selectedId: string | null;
  onSelect: (bookingId: string) => void;
  onBack: () => void;
  /** The open conversation, or null when none is picked. */
  open: { name: string; experience: string; bookingHref: string } | null;
  thread: MessageThreadViewModel;
};

/** The host's inbox: one conversation per booking, the open one beside the list
 * (or instead of it on a phone). `?booking=<id>` opens one, so notification
 * emails and the bell can link straight to it. */
export function useHostMessagesViewModel(): HostMessagesViewModel {
  const router = useRouter();
  const params = useSearchParams();
  const sample = isSample(usePreviewMode());
  const selectedId = sample ? null : params.get("booking");

  const list = useMessageThreads("host", !sample);
  const thread = useMessageThreadViewModel(selectedId, !sample && !!selectedId);

  const threads = useMemo(() => {
    const now = new Date();
    return (list.data?.items ?? []).map((item) => toThreadItem(item, now));
  }, [list.data]);

  const current = threads.find((t) => t.bookingId === selectedId);

  return {
    header: {
      title: "Messages",
      subtitle: "Talk to your guests about their bookings. They see your replies on their booking page.",
      actions: [],
    },
    threads,
    loading: !sample && list.isPending,
    failed: list.isError,
    emptyText: "No messages yet. When a guest writes about a booking, it shows up here.",
    selectedId,
    onSelect: (bookingId) => router.replace(`${MESSAGES_PATH}?booking=${bookingId}`, { scroll: false }),
    onBack: () => router.replace(MESSAGES_PATH, { scroll: false }),
    open: selectedId
      ? {
          name: current?.name ?? "Guest",
          experience: current?.experience ?? "",
          bookingHref: `${HOST_PORTAL_BASE}/bookings?booking=${selectedId}`,
        }
      : null,
    thread,
  };
}
