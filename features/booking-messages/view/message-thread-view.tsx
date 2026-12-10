import { ArrowUp } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

import type { MessageThreadViewModel } from "../view-model/use-message-thread-view-model";

const FOCUS_RING = "focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(245,3,45,0.2)]";

// The messages, oldest at the top, and the reply box underneath. Enter sends;
// Shift+Enter adds a line.
export function MessageThreadView({
  loading,
  failed,
  days,
  empty,
  emptyText = "No messages yet. Say hello.",
  hasOlder,
  loadingOlder,
  onLoadOlder,
  draft,
  onDraftChange,
  count,
  maxLength,
  canSend,
  closedNote,
  sending,
  onSend,
  className,
}: MessageThreadViewModel & { emptyText?: string; className?: string }) {
  const end = useRef<HTMLDivElement>(null);
  const lastId = days.at(-1)?.messages.at(-1)?.id;

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [lastId]);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 py-3" aria-live="polite">
        {loading ? (
          <div aria-label="Loading messages" className="flex flex-col gap-3">
            <span className="h-10 w-2/3 animate-pulse rounded-2xl bg-[#F4F4F4]" />
            <span className="ml-auto h-10 w-1/2 animate-pulse rounded-2xl bg-[#F4F4F4]" />
          </div>
        ) : failed ? (
          <p className="py-6 text-center text-sm text-[#6F6B72]">We couldn&apos;t load these messages. Try again in a moment.</p>
        ) : empty ? (
          <p className="py-6 text-center text-sm text-[#6F6B72]">{emptyText}</p>
        ) : (
          <>
            {hasOlder && (
              <div className="mb-3 text-center">
                <button
                  type="button"
                  onClick={onLoadOlder}
                  disabled={loadingOlder}
                  className={cn("cursor-pointer rounded-full px-3 py-1 text-xs font-medium text-[#6F6B72] hover:bg-[#F4F2EE]", FOCUS_RING)}
                >
                  {loadingOlder ? "Loading…" : "Show earlier messages"}
                </button>
              </div>
            )}
            {days.map((day) => (
              <section key={day.label} aria-label={day.label} className="mb-3">
                <p className="mb-2 text-center text-[11.5px] font-medium text-[#A09DA3]">{day.label}</p>
                <ul className="flex flex-col gap-1.5">
                  {day.messages.map((message) => (
                    <li key={message.id} className={cn("flex flex-col", message.mine ? "items-end" : "items-start")}>
                      <p
                        className={cn(
                          "max-w-[80%] rounded-2xl px-3.5 py-2 text-[14px] leading-5 break-words whitespace-pre-wrap",
                          message.mine ? "rounded-br-md bg-[#F5032D] text-white" : "rounded-bl-md bg-[#F4F2EE] text-[#333134]",
                        )}
                      >
                        <span className="sr-only">{message.mine ? "You: " : "Them: "}</span>
                        {message.text}
                      </p>
                      <span className="mt-0.5 px-1 text-[11px] text-[#A09DA3]">
                        {message.time}
                        {message.seen && " · Seen"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div ref={end} />
          </>
        )}
      </div>

      {closedNote ? (
        <p className="border-t border-[#EEEEEE] px-1 pt-3 text-center text-[13px] text-[#6F6B72]">{closedNote}</p>
      ) : (
        <form
          className="border-t border-[#EEEEEE] pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            onSend();
          }}
        >
          <div className="flex items-end gap-2">
            <label className="sr-only" htmlFor="message-draft">
              Message
            </label>
            <textarea
              id="message-draft"
              rows={1}
              value={draft}
              maxLength={maxLength}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  onSend();
                }
              }}
              placeholder="Write a message"
              disabled={!canSend}
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl bg-white px-3.5 py-2.5 text-[14px] text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7] outline-none placeholder:text-[#A09DA3] focus:shadow-[inset_0_0_0_1.5px_#F5032D]"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!canSend || sending || !draft.trim()}
              className={cn(
                "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F5032D] text-white transition-opacity disabled:cursor-default disabled:opacity-40",
                FOCUS_RING,
              )}
            >
              <ArrowUp aria-hidden className="size-5" />
            </button>
          </div>
          {count && <p className="mt-1 text-right text-[11.5px] text-[#6F6B72]">{count}</p>}
        </form>
      )}
    </div>
  );
}
