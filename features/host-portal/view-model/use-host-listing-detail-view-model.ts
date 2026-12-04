import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { apiErrorMessage } from "@/lib/api-error";

import { missingLine } from "../model/guide-listings";
import {
  missingForPublish,
  useDeleteGuideExperience,
  useDuplicateGuideExperience,
  useGuideListingAction,
} from "../model/guide-listings-api";
import type { GuideListingAction } from "../model/guide-listings.types";
import { BANNER_TONE, capitalise, DETAIL_TABS, dateFill, payout, RULE_LABELS } from "../model/listing-detail";
import { useHostListingDetail } from "../model/listing-detail-data";
import type { DetailAction, DetailTab, ListingDetail } from "../model/listing-detail.types";
import type { HostListing } from "../model/listings.types";
import { isSample } from "../model/listings-data";
import { SAMPLE_REVIEWS } from "../model/sample-reviews";
import { HOST_PORTAL_BASE } from "../model/nav";
import type { HostPageHeader } from "./use-host-home-view-model";
import { doneMessage } from "./use-host-listings-view-model";
import { type HostReviewList, useHostReviewList } from "./use-host-review-list";
import { usePreviewMode } from "./use-preview-mode";

export type HostListingDetailViewModel = {
  header: HostPageHeader;
  /** No such listing for this host. */
  notFound: boolean;
  /** Still fetching the listing. */
  loading: boolean;
  listingsHref: string;
  calendarHref: string;
  listing: HostListing | null;
  detail: ListingDetail | null;
  banner: { tone: "amber" | "grey" | "blue" | "red"; title: string; body: string; button: string; onButton: () => void } | null;
  stats: ListingDetail["stats"];
  dates: { date: string; when: string; seats: string; percent: number; full: boolean; onGuests: () => void }[];
  tabs: { tab: DetailTab; active: boolean; onSelect: () => void }[];
  tab: DetailTab;
  /** The Reviews tab: this listing's reviews, with a reply under each. */
  reviews: HostReviewList;
  rules: { label: string; value: string }[];
  next: { title: string; meta: string; cue: string; onGuests: () => void } | null;
  pay: ReturnType<typeof payout>;
  meetCue: string;
  actions: { label: string; onClick: () => void }[];
};

const NOT_CONNECTED = "This will work once your experiences are connected.";
const BASE = HOST_PORTAL_BASE;
const STATUS_ACTIONS: DetailAction[] = ["hide", "show", "pause", "resume", "archive", "unarchive"];

export function useHostListingDetailViewModel(id: string): HostListingDetailViewModel {
  const router = useRouter();
  const preview = usePreviewMode();
  const { listing, detail, loading } = useHostListingDetail(id, preview);
  // The design's sample listings aren't in itin, so they open an empty builder.
  const editHref = preview === "full" ? `${BASE}/listings/new` : `${BASE}/listings/new?id=${id}`;
  const [tab, setTab] = useState<DetailTab>("About");
  const change = useGuideListingAction();
  const copy = useDuplicateGuideExperience();
  const remove = useDeleteGuideExperience();
  const title = listing?.title ?? "The experience";
  const sample = isSample(preview);
  // Loaded once the host opens the tab.
  const reviews = useHostReviewList({
    experienceId: id,
    sample: sample ? SAMPLE_REVIEWS.filter((r) => r.experience_id === id) : null,
    enabled: tab === "Reviews" && !!listing,
  });

  const changeStatus = (action: GuideListingAction) =>
    change.mutate(
      { id, action },
      {
        onSuccess: () => toast.success(doneMessage(action, title)),
        onError: (error) => {
          const missing = missingForPublish(error);
          if (missing) {
            toast.error(`Add ${missingLine(missing)} before it goes live`, {
              action: { label: "Fix it", onClick: () => router.push(editHref) },
            });
          } else toast.error(apiErrorMessage(error, "Couldn't change the experience. Please try again."));
        },
      },
    );

  const duplicate = () =>
    copy.mutate(id, {
      onSuccess: (created) => {
        toast.success(`Copied ${title}. Edit the copy and publish it when it's ready`);
        router.push(`${BASE}/listings/new?id=${created.id}`);
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Couldn't copy the experience. Please try again.")),
    });

  // No dialog on this page: the toast asks first, and the delete waits for a yes.
  const askToDelete = () =>
    toast.warning(`Delete ${title} for good? Its reviews go with it.`, {
      duration: 15000,
      action: {
        label: "Delete",
        onClick: () =>
          remove.mutate(id, {
            onSuccess: () => {
              toast.success(`${title} is deleted`);
              router.push(`${BASE}/listings`);
            },
            onError: (error) => toast.error(apiErrorMessage(error, "Couldn't delete the experience. Please try again.")),
          }),
      },
    });

  const run = (action: DetailAction) => {
    switch (action) {
      case "edit":
      case "fix":
        router.push(editHref);
        return;
      case "block-date":
      case "add-dates":
        router.push(`${BASE}/calendar`);
        return;
      case "past-bookings":
      case "see-guests":
        router.push(`${BASE}/bookings`);
        return;
      case "copy-link":
        void navigator.clipboard
          ?.writeText(`${window.location.origin}/experiences/${id}`)
          .then(() => toast.success("Link copied"))
          .catch(() => toast.error("Couldn't copy the link"));
        return;
      default:
        if (isSample(preview) || action === "withdraw") toast.info(NOT_CONNECTED);
        else if (action === "duplicate") duplicate();
        else if (action === "delete") askToDelete();
        else if (STATUS_ACTIONS.includes(action)) changeStatus(action as GuideListingAction);
        else toast.info(NOT_CONNECTED);
    }
  };

  const toGuests = () => run("see-guests");
  const first = detail?.dates[0];

  return {
    header: {
      title: listing?.title ?? "Experience",
      chip: listing?.status,
      subtitle: listing ? `${listing.cat} · ${listing.sub}` : "",
      actions: listing && listing.status !== "Archived" ? [{ label: "Edit experience", href: editHref, primary: true }] : [],
    },
    notFound: !loading && (!listing || !detail),
    loading,
    listingsHref: `${BASE}/listings`,
    calendarHref: `${BASE}/calendar`,
    listing,
    detail,
    banner: detail?.banner
      ? {
          tone: BANNER_TONE[detail.banner.kind],
          title: detail.banner.title,
          body: detail.banner.body,
          button: detail.banner.button.label,
          onButton: () => run(detail.banner!.button.action),
        }
      : null,
    stats: detail?.stats ?? [],
    dates: (detail?.dates ?? []).map((d) => ({ date: d.date, when: d.when, ...dateFill(d.taken, d.cap), onGuests: toGuests })),
    tabs: DETAIL_TABS.map((t) => ({ tab: t, active: t === tab, onSelect: () => setTab(t) })),
    tab,
    reviews,
    rules: detail ? RULE_LABELS.map((label, i) => ({ label, value: detail.rules[i] ?? "" })) : [],
    next: detail && first ? { title: first.date, meta: `${first.when} · ${first.taken} of ${first.cap} booked`, cue: detail.cue, onGuests: toGuests } : null,
    pay: detail ? payout(detail) : payout({ guests: 0, price: 0 }),
    meetCue: detail ? capitalise(detail.cue) : "",
    actions: (detail?.actions ?? []).map((a) => ({ label: a.label, onClick: () => run(a.action) })),
  };
}
