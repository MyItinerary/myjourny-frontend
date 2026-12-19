import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { apiErrorMessage } from "@/lib/api-error";

import {
  CATEGORY_TREE,
  filterListings,
  hasActiveFilters,
  listingsSummary,
  NO_FILTERS,
  priceLabel,
  RATING_OPTIONS,
  resultLine,
  listingHref,
  rowActions,
  draftsFirst,
  sortListings,
  STATUS_OPTIONS,
} from "../model/listing-table";
import { missingLine } from "../model/guide-listings";
import {
  missingForPublish,
  useDeleteGuideExperience,
  useDuplicateGuideExperience,
  useGuideBulkListingAction,
  useGuideListingAction,
} from "../model/guide-listings-api";
import type { GuideBulkResult, GuideListingAction } from "../model/guide-listings.types";
import { lastSavedListing } from "../model/last-saved";
import { isSample, useHostListings } from "../model/listings-data";
import type { FilterGroup } from "../model/filter-group.types";
import type {
  BulkAction,
  HostListing,
  ListingFilters,
  ListingRowAction,
  ListingSortKey,
} from "../model/listings.types";
import { HOST_PORTAL_BASE } from "../model/nav";
import type { HostPageHeader } from "./use-host-home-view-model";
import { usePreviewMode } from "./use-preview-mode";

export type ListingColumn = { key: ListingSortKey; label: string; direction: "asc" | "desc" | null };

export type ListingRow = {
  listing: HostListing;
  selected: boolean;
  price: string;
  /** "per person", under the price. */
  priceUnit: string;
  actions: { action: ListingRowAction; label: string; danger: boolean }[];
  /** Where the listing's name leads: its details, or the builder for a draft. */
  href: string;
};

export type DeleteDialog =
  | { kind: "blocked"; id: string; title: string; upcoming: number }
  | { kind: "ok"; id: string; title: string; rating: string | null };

export type HostListingsViewModel = {
  header: HostPageHeader;
  /** Still fetching the host's listings. */
  loading: boolean;
  /** A host with no listings at all. */
  isEmpty: boolean;
  newListingHref: string;
  query: string;
  onQuery: (query: string) => void;
  resultLine: string;
  hasFilters: boolean;
  onClearFilters: () => void;
  groups: FilterGroup[];
  onPick: (key: string, value: string, subcategory?: string) => void;
  columns: ListingColumn[];
  onSort: (key: ListingSortKey) => void;
  rows: ListingRow[];
  /** Filters took everything away. */
  noMatches: boolean;
  onShowEverything: () => void;
  selection: {
    count: number;
    label: string;
    allSelected: boolean;
    onToggleAll: () => void;
    onToggleRow: (id: string) => void;
    onClear: () => void;
    onBulk: (action: BulkAction) => void;
  };
  onRowAction: (listing: HostListing, action: ListingRowAction) => void;
  dialog: DeleteDialog | null;
  onCloseDialog: () => void;
  /** "Hide it instead" or "Archive it instead". */
  onDialogConfirm: () => void;
  /** Delete the listing for good. */
  onDialogDelete: () => void;
};

const COLUMNS: { key: ListingSortKey; label: string }[] = [
  { key: "title", label: "Experience" },
  { key: "cat", label: "Category" },
  { key: "status", label: "Status" },
  { key: "price", label: "Price" },
  { key: "next", label: "Next date" },
  { key: "bookings", label: "Booked" },
  { key: "rating", label: "Rating" },
];

// The design's sample listings aren't in itin, so changing them only says so.
const NOT_CONNECTED = "This will work once your experiences are connected.";

/** What the toast says once an action has worked on one listing. */
export function doneMessage(action: GuideListingAction, title: string): string {
  switch (action) {
    case "hide":
      return `${title} is hidden from search`;
    case "show":
      return `${title} is back in search`;
    case "pause":
      return `New bookings for ${title} are paused`;
    case "resume":
      return `${title} is taking bookings again`;
    case "archive":
      return `${title} is archived`;
    case "unarchive":
      return `${title} is restored. Publish it from the editor when you're ready`;
  }
}

const BULK_DONE: Record<GuideListingAction, string> = {
  hide: "hidden from search",
  show: "back in search",
  pause: "paused",
  resume: "taking bookings again",
  archive: "archived",
  unarchive: "restored",
};

const experiences = (n: number) => `${n} ${n === 1 ? "experience" : "experiences"}`;

/** "3 experiences paused" and, when some couldn't be, why. */
export function bulkMessage(action: GuideListingAction, result: GuideBulkResult): { title: string; description?: string } {
  const title = result.updated.length
    ? `${experiences(result.updated.length)} ${BULK_DONE[action]}`
    : "Nothing changed";
  if (!result.skipped.length) return { title };
  const reasons = [...new Set(result.skipped.map((s) => s.reason))].join(". ");
  return { title, description: `${experiences(result.skipped.length)} skipped: ${reasons}.` };
}

export function useHostListingsViewModel(): HostListingsViewModel {
  const router = useRouter();
  const preview = usePreviewMode();
  const { listings, loading } = useHostListings(preview);
  const remove = useDeleteGuideExperience();
  const change = useGuideListingAction();
  const bulk = useGuideBulkListingAction();
  const copy = useDuplicateGuideExperience();

  const [filters, setFilters] = useState<ListingFilters>(NO_FILTERS);
  const [sortKey, setSortKey] = useState<ListingSortKey>("next");
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  // Until the host picks a column to sort by, drafts come first, the one just saved on top.
  const [sorted, setSorted] = useState(false);
  const [lastSaved] = useState(lastSavedListing);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<DeleteDialog | null>(null);

  const newListingHref = `${HOST_PORTAL_BASE}/listings/new`;
  const filtered = filterListings(listings, filters);
  const shown = sorted ? sortListings(filtered, sortKey, sortDir) : draftsFirst(sortListings(filtered, sortKey, sortDir), lastSaved);
  const visibleSelected = selected.filter((id) => shown.some((l) => l.id === id));
  const allSelected = shown.length > 0 && visibleSelected.length === shown.length;

  // Changing what's shown starts a fresh selection.
  const refilter = (next: Partial<ListingFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
    setSelected([]);
  };

  const groups: FilterGroup[] = [
    {
      key: "status",
      label: "Status",
      current: filters.status === "All" ? "Any" : filters.status,
      active: filters.status !== "All",
      anyValue: "All",
      anyLabel: "Any status",
      options: STATUS_OPTIONS.map((s) => ({ value: s, label: s, selected: filters.status === s, subs: [] })),
    },
    {
      key: "category",
      label: "Category",
      current: filters.subcategory !== "All" ? filters.subcategory : filters.category === "All" ? "Any" : filters.category,
      active: filters.category !== "All" || filters.subcategory !== "All",
      anyValue: "All",
      anyLabel: "Any category",
      options: Object.entries(CATEGORY_TREE).map(([category, subs]) => ({
        value: category,
        label: category,
        selected: filters.category === category && filters.subcategory === "All",
        subs: subs.map((s) => ({ value: s, selected: filters.category === category && filters.subcategory === s })),
      })),
    },
    {
      key: "rating",
      label: "Rating",
      current: filters.rating === "All" ? "Any" : filters.rating,
      active: filters.rating !== "All",
      anyValue: "All",
      anyLabel: "Any rating",
      options: RATING_OPTIONS.filter((r) => r !== "All").map((r) => ({ value: r, label: r, selected: filters.rating === r, subs: [] })),
    },
  ];

  const onPick = (key: string, value: string, subcategory?: string) => {
    if (key === "status") refilter({ status: value as ListingFilters["status"] });
    else if (key === "rating") refilter({ rating: value as ListingFilters["rating"] });
    else refilter({ category: value, subcategory: subcategory ?? "All" });
  };

  const editHref = (id: string) => `${newListingHref}?id=${id}`;

  const runAction = (listing: Pick<HostListing, "id" | "title">, action: GuideListingAction) => {
    if (isSample(preview)) {
      toast.info(NOT_CONNECTED);
      return;
    }
    change.mutate(
      { id: listing.id, action },
      {
        onSuccess: () => toast.success(doneMessage(action, listing.title)),
        onError: (error) => {
          const missing = missingForPublish(error);
          if (missing) {
            toast.error(`Add ${missingLine(missing)} before it goes live`, {
              action: { label: "Fix it", onClick: () => router.push(editHref(listing.id)) },
            });
          } else toast.error(apiErrorMessage(error, "Couldn't change the experience. Please try again."));
        },
      },
    );
  };

  const duplicate = (listing: HostListing) => {
    if (isSample(preview)) {
      toast.info(NOT_CONNECTED);
      return;
    }
    copy.mutate(listing.id, {
      onSuccess: (created) => {
        toast.success(`Copied ${listing.title}. Edit the copy and publish it when it's ready`);
        router.push(editHref(created.id));
      },
      onError: (error) => toast.error(apiErrorMessage(error, "Couldn't copy the experience. Please try again.")),
    });
  };

  const onRowAction = (listing: HostListing, action: ListingRowAction) => {
    switch (action) {
      case "details":
        router.push(listingHref(listing, HOST_PORTAL_BASE));
        return;
      case "edit":
        // The design's sample listings aren't in itin, so they open an empty builder.
        router.push(isSample(preview) ? newListingHref : editHref(listing.id));
        return;
      case "copy-link":
        void navigator.clipboard
          ?.writeText(`${window.location.origin}/experiences/${listing.id}`)
          .then(() => toast.success("Link copied"))
          .catch(() => toast.error("Couldn't copy the link"));
        return;
      case "delete":
        setDialog(
          listing.future > 0
            ? { kind: "blocked", id: listing.id, title: listing.title, upcoming: listing.future }
            : { kind: "ok", id: listing.id, title: listing.title, rating: listing.rating === "-" ? null : listing.rating },
        );
        return;
      case "duplicate":
        duplicate(listing);
        return;
      default:
        runAction(listing, action);
    }
  };

  return {
    header: {
      title: "Your experiences",
      subtitle: loading ? "" : listingsSummary(listings),
      actions: [{ label: "Start a new experience", href: newListingHref, primary: true }],
    },
    loading,
    isEmpty: !loading && listings.length === 0,
    newListingHref,
    query: filters.q,
    onQuery: (q) => refilter({ q }),
    resultLine: resultLine(shown.length, listings.length),
    hasFilters: hasActiveFilters(filters),
    onClearFilters: () => refilter(NO_FILTERS),
    groups,
    onPick,
    columns: COLUMNS.map((c) => ({ ...c, direction: sorted && sortKey === c.key ? (sortDir === 1 ? "asc" : "desc") : null })),
    onSort: (key) => {
      setSorted(true);
      setSortDir(sorted && key === sortKey ? (sortDir === 1 ? -1 : 1) : 1);
      setSortKey(key);
    },
    rows: shown.map((listing) => ({
      listing,
      selected: selected.includes(listing.id),
      price: priceLabel(listing.price),
      priceUnit: listing.priceUnit ?? "",
      actions: rowActions(listing),
      href: listingHref(listing, HOST_PORTAL_BASE),
    })),
    noMatches: listings.length > 0 && shown.length === 0,
    onShowEverything: () => refilter(NO_FILTERS),
    selection: {
      count: visibleSelected.length,
      label: `${visibleSelected.length} ${visibleSelected.length === 1 ? "experience" : "experiences"} selected`,
      allSelected,
      onToggleAll: () => setSelected(allSelected ? [] : shown.map((l) => l.id)),
      onToggleRow: (id) => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id])),
      onClear: () => setSelected([]),
      onBulk: (action) => {
        if (isSample(preview)) toast.info(NOT_CONNECTED);
        else {
          bulk.mutate(
            { ids: visibleSelected, action },
            {
              onSuccess: (result) => {
                const { title, description } = bulkMessage(action, result);
                if (result.skipped.length) toast.warning(title, { description });
                else toast.success(title);
              },
              onError: (error) => toast.error(apiErrorMessage(error, "Couldn't change those experiences. Please try again.")),
            },
          );
        }
        setSelected([]);
      },
    },
    onRowAction,
    dialog,
    onCloseDialog: () => setDialog(null),
    onDialogConfirm: () => {
      if (dialog) runAction(dialog, dialog.kind === "blocked" ? "hide" : "archive");
      setDialog(null);
    },
    onDialogDelete: () => {
      // The sample host deletes nothing.
      if (dialog?.kind !== "ok" || isSample(preview)) toast.info(NOT_CONNECTED);
      else {
        const { title } = dialog;
        remove.mutate(dialog.id, {
          onSuccess: () => toast.success(`${title} is deleted`),
          onError: (error) => toast.error(apiErrorMessage(error, "Couldn't delete the experience. Please try again.")),
        });
      }
      setDialog(null);
    },
  };
}
