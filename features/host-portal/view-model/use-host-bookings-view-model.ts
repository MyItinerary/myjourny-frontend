import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { apiErrorMessage } from "@/lib/api-error";

import {
  BOOKING_STATUS_OPTIONS,
  BOOKING_WHEN_OPTIONS,
  bookingChip,
  bookingsResultLine,
  bookingsSummary,
  filterBookings,
  hasActiveBookingFilters,
  NO_BOOKING_FILTERS,
  uniqueListings,
} from "../model/booking-table";
import type { BookingFilters, BookingWhenFilter, HostBooking } from "../model/bookings.types";
import { useHostBookings } from "../model/bookings-data";
import { useCancelBooking, useCompleteBooking } from "../model/booking-actions-api";
import { useNoShow } from "../model/check-in-api";
import { isSample } from "../model/listings-data";
import type { FilterGroup } from "../model/filter-group.types";
import type { ListingStatus } from "../model/home.types";
import { HOST_PORTAL_BASE } from "../model/nav";
import type { HostPageHeader } from "./use-host-home-view-model";
import { useNow } from "./use-now";
import { useToday } from "./use-today";
import { usePreviewMode } from "./use-preview-mode";

export type BookingRow = { booking: HostBooking; chip: ListingStatus };

export type BookingDetail = {
  booking: HostBooking;
  chip: ListingStatus;
  /** "Accept, 2 places" */
  acceptLabel: string;
  /** On the session day, before they're scanned in. */
  canCheckIn: boolean;
  /** Once the session has started and they haven't been scanned in. */
  canReportNoShow: boolean;
  /** A no-show reported by mistake can be taken back. */
  canUndoNoShow: boolean;
  /** Once the session has started, the guide can finish it themselves. */
  canComplete: boolean;
  /** Before the session starts, unless a cancellation is already with MyJourny. */
  canCancel: boolean;
  /** The cancel form, while the guide is filling it in. */
  cancel: { reason: string; canConfirm: boolean; note: string } | null;
  scanHref: string;
};

export type HostBookingsViewModel = {
  header: HostPageHeader;
  query: string;
  onQuery: (query: string) => void;
  resultLine: string;
  hasFilters: boolean;
  onClearFilters: () => void;
  groups: FilterGroup[];
  onPick: (key: string, value: string) => void;
  scanHref: string;
  rows: BookingRow[];
  /** Waiting for the guide's bookings to load. */
  loading: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  /** Nothing to show: no bookings yet, or the filters took them all away. */
  none: boolean;
  onShowEverything: () => void;
  onOpen: (id: string) => void;
  detail: BookingDetail | null;
  onCloseDetail: () => void;
  onAccept: () => void;
  onSayNo: () => void;
  onReportNoShow: () => void;
  onUndoNoShow: () => void;
  /** A no-show is being saved. */
  savingNoShow: boolean;
  onComplete: () => void;
  completing: boolean;
  onStartCancel: () => void;
  onCancelReason: (reason: string) => void;
  onConfirmCancel: () => void;
  onKeepBooking: () => void;
  cancellingBooking: boolean;
};

// Requests only exist in the design preview; these say so rather than pretending.
const NOT_CONNECTED = "This will work once your bookings are connected.";

/** The session has started (today or earlier) and they weren't scanned in.
 * itin checks the start time itself. */
const noShowPossible = (b: HostBooking) =>
  !b.checkedIn && !b.noShow && (b.tab === "Completed" || (b.tab === "Upcoming" && (b.when === "today" || b.when === "past")));

/** The session has started. Without a start time, a past date counts. */
const started = (b: HostBooking, now: number | null) =>
  b.startsAt != null && now !== null ? b.startsAt <= now : b.when === "past";

export function useHostBookingsViewModel(): HostBookingsViewModel {
  const preview = usePreviewMode();
  const today = useToday();
  const { bookings, loading, hasMore, loadingMore, loadMoreFailed, onLoadMore } = useHostBookings(preview, today);
  const sample = isSample(preview);
  const noShow = useNoShow();
  const complete = useCompleteBooking();
  const cancelBooking = useCancelBooking();
  const now = useNow();
  // The booking whose cancel form is open, and the reason typed so far.
  const [cancelling, setCancelling] = useState<{ id: string; reason: string } | null>(null);
  // Every real booking is instant, so there are no requests to filter by.
  const statusOptions = sample ? BOOKING_STATUS_OPTIONS : BOOKING_STATUS_OPTIONS.filter((o) => o !== "Requests");

  const [filters, setFilters] = useState<BookingFilters>(NO_BOOKING_FILTERS);
  // ?booking=<id> opens that booking (Home's "needs you" links land here).
  const [openId, setOpenId] = useState<string | null>(useSearchParams().get("booking"));

  const shown = filterBookings(bookings, filters);
  const open = bookings.find((b) => b.id === openId) ?? null;

  // Search and filters run on the bookings loaded so far, and a ?booking= link can point past the
  // first page, so keep loading until everything is in. Stop if a page fails to load.
  const needsMore = hasActiveBookingFilters(filters) || (openId !== null && open === null);
  useEffect(() => {
    if (needsMore && hasMore && !loadingMore && !loadMoreFailed) onLoadMore();
  }, [needsMore, hasMore, loadingMore, loadMoreFailed, onLoadMore]);

  const group = (
    key: string,
    label: string,
    anyValue: string,
    anyLabel: string,
    current: string,
    options: string[],
  ): FilterGroup => ({
    key,
    label,
    current: current === anyValue ? "Any" : current,
    active: current !== anyValue,
    anyValue,
    anyLabel,
    options: options.map((o) => ({ value: o, label: o, selected: current === o, subs: [] })),
  });

  const onPick = (key: string, value: string) => {
    if (key === "status") setFilters((f) => ({ ...f, status: value as BookingFilters["status"] }));
    else if (key === "listing") setFilters((f) => ({ ...f, listing: value }));
    else setFilters((f) => ({ ...f, when: value as BookingWhenFilter }));
  };

  return {
    header: { title: "Bookings", subtitle: bookingsSummary(bookings), actions: [] },
    query: filters.q,
    onQuery: (q) => setFilters((f) => ({ ...f, q })),
    resultLine: bookingsResultLine(shown.length, bookings.length, hasMore),
    hasFilters: hasActiveBookingFilters(filters),
    onClearFilters: () => setFilters(NO_BOOKING_FILTERS),
    groups: [
      group("status", "Status", "All", "Any status", filters.status, statusOptions),
      group("listing", "Experience", "All", "Any experience", filters.listing, uniqueListings(bookings)),
      group("when", "When", "All dates", "All dates", filters.when, BOOKING_WHEN_OPTIONS),
    ],
    onPick,
    scanHref: `${HOST_PORTAL_BASE}/bookings/scan`,
    rows: shown.map((booking) => ({ booking, chip: bookingChip(booking.status) })),
    loading,
    hasMore,
    loadingMore,
    onLoadMore,
    none: !loading && shown.length === 0,
    onShowEverything: () => setFilters(NO_BOOKING_FILTERS),
    onOpen: setOpenId,
    detail: open
      ? {
          booking: open,
          chip: bookingChip(open.status),
          acceptLabel: `Accept, ${open.guests} ${open.guests === 1 ? "place" : "places"}`,
          canCheckIn: sample ? open.tab === "Upcoming" : open.tab === "Upcoming" && open.when === "today" && !open.checkedIn && !open.noShow,
          canReportNoShow: sample ? open.tab === "Upcoming" : noShowPossible(open),
          canUndoNoShow: !sample && !!open.noShow,
          canComplete: !sample && open.tab === "Upcoming" && !open.cancelling && started(open, now),
          canCancel: !sample && open.tab === "Upcoming" && !open.cancelling && now !== null && !started(open, now),
          cancel:
            cancelling?.id === open.id
              ? {
                  reason: cancelling.reason,
                  canConfirm: cancelling.reason.trim().length >= 3 && !cancelBooking.isPending,
                  note: open.paid
                    ? `MyJourny refunds ${open.name} in full and lets them know. You won't be paid for this booking.`
                    : `${open.name} hasn't paid, so the booking is cancelled straight away and they're told.`,
                }
              : null,
          scanHref: `${HOST_PORTAL_BASE}/bookings/scan`,
        }
      : null,
    onCloseDetail: () => setOpenId(null),
    onAccept: () => toast.info(NOT_CONNECTED),
    onSayNo: () => toast.info(NOT_CONNECTED),
    onReportNoShow: () => {
      if (sample) return void toast.info(NOT_CONNECTED);
      if (!open || noShow.isPending) return;
      noShow.mutate(
        { id: open.id },
        {
          onSuccess: () => toast.success(`${open.name} is marked as a no-show. You're still paid for this booking.`),
          onError: (error) => toast.error(apiErrorMessage(error, "We couldn't save that. Try again.")),
        },
      );
    },
    onUndoNoShow: () => {
      if (!open || noShow.isPending) return;
      noShow.mutate(
        { id: open.id, undo: true },
        {
          onSuccess: () => toast.success("The no-show is taken back."),
          onError: (error) => toast.error(apiErrorMessage(error, "We couldn't save that. Try again.")),
        },
      );
    },
    savingNoShow: noShow.isPending,
    onComplete: () => {
      if (!open || complete.isPending) return;
      complete.mutate(open.id, {
        onSuccess: () => toast.success(`${open.name}'s booking is marked as complete.`),
        onError: (error) => toast.error(apiErrorMessage(error, "We couldn't save that. Try again.")),
      });
    },
    completing: complete.isPending,
    onStartCancel: () => open && setCancelling({ id: open.id, reason: "" }),
    onCancelReason: (reason) => setCancelling((c) => (c ? { ...c, reason: reason.slice(0, 2000) } : c)),
    onConfirmCancel: () => {
      if (!open || !cancelling || cancelling.reason.trim().length < 3 || cancelBooking.isPending) return;
      cancelBooking.mutate(
        { id: open.id, reason: cancelling.reason.trim() },
        {
          onSuccess: (result) => {
            setCancelling(null);
            toast.success(
              result.request
                ? `Cancelled. MyJourny will refund ${open.name} in full and let them know.`
                : `Cancelled. ${open.name} has been told.`,
            );
          },
          onError: (error) => toast.error(apiErrorMessage(error, "We couldn't cancel this booking. Try again.")),
        },
      );
    },
    onKeepBooking: () => setCancelling(null),
    cancellingBooking: cancelBooking.isPending,
  };
}
