import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { MessageThreadView, ThreadListView } from "@/features/booking-messages";
import { cn } from "@/lib/utils";

import type { HostMessagesViewModel } from "../view-model/use-host-messages-view-model";

// Conversations on the left, the open one on the right. On a phone, the list
// or the open conversation fills the screen.
export function HostMessagesView({ vm }: { vm: HostMessagesViewModel }) {
  const { open } = vm;
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden border-t border-[#EEEEEE]">
      <aside
        aria-label="Conversations"
        className={cn("w-full shrink-0 overflow-y-auto border-r border-[#EEEEEE] md:block md:w-[340px]", open && "hidden")}
      >
        <ThreadListView
          threads={vm.threads}
          selectedId={vm.selectedId}
          onSelect={vm.onSelect}
          loading={vm.loading}
          failed={vm.failed}
          emptyText={vm.emptyText}
        />
      </aside>

      <section aria-label={open ? `Conversation with ${open.name}` : "Conversation"} className={cn("min-w-0 flex-1 flex-col", open ? "flex" : "hidden md:flex")}>
        {open ? (
          <>
            <header className="flex items-center gap-3 border-b border-[#EEEEEE] px-5 py-3">
              <button
                type="button"
                onClick={vm.onBack}
                aria-label="Back to conversations"
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-[#6F6B72] hover:bg-[#F4F2EE] md:hidden"
              >
                <ChevronLeft aria-hidden className="size-5" />
              </button>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[15px] font-semibold text-[#333134]">{open.name}</h2>
                {open.experience && <p className="truncate text-[12.5px] text-[#6F6B72]">{open.experience}</p>}
              </div>
              <Link href={open.bookingHref} className="shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium text-[#F5032D] hover:bg-[#FDECEF]">
                View booking
              </Link>
            </header>
            <MessageThreadView {...vm.thread} className="min-h-0 flex-1 px-5 pb-4" />
          </>
        ) : (
          <p className="m-auto px-6 text-center text-sm text-[#6F6B72]">Pick a conversation to read it.</p>
        )}
      </section>
    </div>
  );
}
