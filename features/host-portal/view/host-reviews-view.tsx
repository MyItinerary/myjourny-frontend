import type { HostReviewsViewModel } from "../view-model/use-host-reviews-view-model";
import { HostReviewListView } from "./host-review-list-view";

/** The Reviews page: the average and star bars beside every review, each with the host's reply. */
export function HostReviewsView({ vm }: { vm: HostReviewsViewModel }) {
  return (
    <div className="flex-1 overflow-y-auto bg-[#FCFCFC] px-4 pt-5 pb-[90px] sm:px-7">
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        {vm.summary && (
          <section aria-label="Your rating" className="rounded-2xl bg-white p-5 shadow-[inset_0_0_0_1px_#E7E7E7]">
            <p className="font-heading text-[34px] leading-none font-extrabold text-[#333134]">
              {vm.summary.average}
              <span className="ml-1 align-middle text-lg text-[#F5032D]" aria-hidden>
                ★
              </span>
            </p>
            <p className="mt-1.5 text-[12.5px] text-[#6F6B72]">{vm.summary.count}</p>
            <ul className="mt-4 flex flex-col gap-1.5">
              {vm.summary.bars.map((bar) => (
                <li key={bar.star} className="flex items-center gap-2 text-[12px] text-[#6F6B72]">
                  <span className="w-3 text-right">{bar.star}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F0F0F0]">
                    <span className="block h-full rounded-full bg-[#F5032D]" style={{ width: `${bar.percent}%` }} />
                  </span>
                  <span className="w-6 text-right">{bar.count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="rounded-2xl bg-white px-5 pt-4 pb-3 shadow-[inset_0_0_0_1px_#E7E7E7] lg:col-start-2">
          <HostReviewListView list={vm} label="Reviews" />
        </section>
      </div>
    </div>
  );
}
