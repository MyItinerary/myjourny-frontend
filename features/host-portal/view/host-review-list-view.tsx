import { cn } from "@/lib/utils";

import type { HostReviewList } from "../view-model/use-host-review-list";
import { HostReviewCardView } from "./host-review-card-view";

/** The filter chips, the reviews with their replies, and the pages. `label` names the list for screen readers. */
export function HostReviewListView({ list, label }: { list: HostReviewList; label: string }) {
  return (
    <div className="flex flex-col gap-3">
      {list.filters.length > 0 && (
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {list.filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={f.active}
              onClick={f.onSelect}
              className={cn(
                "h-8 cursor-pointer rounded-full px-3.5 text-[12.5px] font-medium",
                f.active ? "bg-[#333134] text-white" : "bg-white text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7] hover:bg-[#FCFCFC]",
              )}
            >
              {f.label} <span className={f.active ? "text-white/70" : "text-[#6F6B72]"}>{f.count}</span>
            </button>
          ))}
        </div>
      )}

      {list.loading && <p className="py-8 text-center text-[13.5px] text-[#6F6B72]">Loading your reviews…</p>}
      {list.error && <p role="alert" className="py-8 text-center text-[13.5px] text-[#6F6B72]">{list.error}</p>}
      {list.empty && <p className="py-8 text-center text-[13.5px] text-[#6F6B72]">{list.empty}</p>}

      {list.reviews.length > 0 && (
        <ul aria-label={label}>
          {list.reviews.map((review) => (
            <HostReviewCardView key={review.id} review={review} />
          ))}
        </ul>
      )}

      {list.pager && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={list.pager.onPrev}
            disabled={!list.pager.canPrev}
            className="h-9 cursor-pointer rounded-full bg-white px-4 text-[13px] font-medium text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Newer
          </button>
          <span className="text-[12.5px] text-[#6F6B72]">{list.pager.label}</span>
          <button
            type="button"
            onClick={list.pager.onNext}
            disabled={!list.pager.canNext}
            className="h-9 cursor-pointer rounded-full bg-white px-4 text-[13px] font-medium text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Older
          </button>
        </nav>
      )}
    </div>
  );
}
