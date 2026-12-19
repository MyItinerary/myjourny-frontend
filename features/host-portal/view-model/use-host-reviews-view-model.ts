import { isSample } from "../model/listings-data";
import { SAMPLE_REVIEWS } from "../model/sample-reviews";
import type { HostPageHeader } from "./use-host-home-view-model";
import { type HostReviewList, useHostReviewList } from "./use-host-review-list";
import { usePreviewMode } from "./use-preview-mode";

export type HostReviewsViewModel = HostReviewList & { header: HostPageHeader };

/** The Reviews page: every review of the host's experiences, with a reply under each. */
export function useHostReviewsViewModel(): HostReviewsViewModel {
  const sample = isSample(usePreviewMode());
  const list = useHostReviewList({ sample: sample ? SAMPLE_REVIEWS : null });
  return {
    header: {
      title: "Reviews",
      subtitle: "What guests said about your experiences. Reply once to each; travellers see your reply under the review.",
      actions: [],
    },
    ...list,
  };
}
