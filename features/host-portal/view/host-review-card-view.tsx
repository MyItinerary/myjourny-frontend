import Image from "next/image";

import { cn } from "@/lib/utils";

import type { HostReviewCard } from "../view-model/use-host-review-list";

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="text-xs tracking-[1px] text-[#F5032D]">
      {"★".repeat(rating)}
      <span className="text-[#E7E7E7]">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

/** One guest review, the host's reply under it, and the box to write or edit that reply. */
export function HostReviewCardView({ review }: { review: HostReviewCard }) {
  const box = review.box;
  return (
    <li className="flex flex-col gap-2.5 py-[18px] shadow-[inset_0_-1px_0_#F0F0F0] last:shadow-none">
      <div className="flex items-center gap-2.5">
        {review.avatarUrl ? (
          <Image src={review.avatarUrl} alt="" width={32} height={32} unoptimized className="size-8 shrink-0 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F4F2EE] text-[11.5px] font-medium text-[#333134]">
            {review.initials}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-medium text-[#333134]">{review.author}</p>
          <p className="truncate text-[11.5px] text-[#6F6B72]">
            {review.listing ? `${review.listing} · ${review.when}` : review.when}
          </p>
        </div>
        <Stars rating={review.rating} />
      </div>

      {review.text && <p className="text-[13.5px] leading-relaxed text-pretty whitespace-pre-line text-[#333134]">{review.text}</p>}

      {review.reply && !box && (
        <div className="rounded-xl bg-[#F4F2EE] px-3.5 py-3">
          <p className="text-[12px] font-medium text-[#333134]">
            Your reply <span className="font-normal text-[#6F6B72]">· {review.reply.when}</span>
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-pretty whitespace-pre-line text-[#333134]">{review.reply.text}</p>
        </div>
      )}

      {box ? (
        <div className="flex flex-col gap-2">
          <label className="sr-only" htmlFor={`reply-${review.id}`}>
            Your reply to {review.author}
          </label>
          <textarea
            id={`reply-${review.id}`}
            autoFocus
            rows={3}
            value={box.text}
            onChange={(e) => box.onChange(e.target.value)}
            placeholder={`Thank ${review.author.split(" ")[0]}, or say what you've changed. Travellers see this under the review.`}
            className="w-full resize-y rounded-xl bg-white px-3.5 py-3 text-[13.5px] leading-relaxed text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7] outline-none placeholder:text-[#A09DA3] focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-[11.5px] text-[#A09DA3]">{box.count}</span>
            <button
              type="button"
              onClick={box.onCancel}
              className="h-9 cursor-pointer rounded-full bg-white px-4 text-[13px] font-medium text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={box.onSend}
              disabled={!box.canSend}
              className="h-9 cursor-pointer rounded-full bg-[#F5032D] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#FF4540] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {box.sending ? "Posting…" : box.editing ? "Save reply" : "Post reply"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={review.onReply}
          className={cn("self-start cursor-pointer text-[12.5px] font-medium", review.reply ? "text-[#6F6B72] underline" : "text-[#F5032D]")}
        >
          {review.replyLabel}
        </button>
      )}
    </li>
  );
}
