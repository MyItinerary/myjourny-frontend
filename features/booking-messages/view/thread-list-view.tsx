import Image from "next/image";

import { cn } from "@/lib/utils";

import type { ThreadItem } from "../model/booking-messages.types";

export type ThreadListViewProps = {
  threads: ThreadItem[];
  selectedId: string | null;
  onSelect: (bookingId: string) => void;
  loading: boolean;
  failed: boolean;
  emptyText: string;
};

// A list of conversations, latest first, with the unread count on each.
export function ThreadListView({ threads, selectedId, onSelect, loading, failed, emptyText }: ThreadListViewProps) {
  if (loading) {
    return (
      <ul aria-label="Loading conversations" className="flex flex-col gap-2 p-3">
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-14 animate-pulse rounded-xl bg-[#F4F4F4]" />
        ))}
      </ul>
    );
  }
  if (failed) return <p className="p-6 text-center text-sm text-[#6F6B72]">We couldn&apos;t load your messages. Try again in a moment.</p>;
  if (threads.length === 0) return <p className="p-6 text-center text-sm text-[#6F6B72]">{emptyText}</p>;

  return (
    <ul aria-label="Conversations" className="flex flex-col p-1.5">
      {threads.map((thread) => {
        const selected = thread.bookingId === selectedId;
        return (
          <li key={thread.bookingId}>
            <button
              type="button"
              onClick={() => onSelect(thread.bookingId)}
              aria-current={selected ? "true" : undefined}
              className={cn(
                "flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:shadow-[inset_0_0_0_1.5px_#F5032D] focus-visible:outline-none",
                selected ? "bg-[#F4F2EE]" : "hover:bg-[#FAF9F7]",
              )}
            >
              {thread.avatarUrl ? (
                <Image src={thread.avatarUrl} alt="" width={40} height={40} unoptimized className="size-10 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#F4F2EE] text-sm font-semibold text-[#333134]">
                  {thread.initials}
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-[14px] text-[#333134]", thread.unread ? "font-semibold" : "font-medium")}>
                    {thread.name}
                  </span>
                  <span className="shrink-0 text-[11.5px] text-[#A09DA3]">{thread.when}</span>
                </span>
                <span className="block truncate text-[12px] text-[#A09DA3]">{thread.experience}</span>
                <span className="flex items-center gap-2">
                  <span className={cn("min-w-0 flex-1 truncate text-[13px]", thread.unread ? "text-[#333134]" : "text-[#6F6B72]")}>
                    {thread.preview}
                  </span>
                  {thread.unread > 0 && (
                    <span
                      aria-label={`${thread.unread} unread`}
                      className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[#F5032D] px-1 text-[11px] font-medium text-white"
                    >
                      {thread.unread}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
