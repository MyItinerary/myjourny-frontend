import { useMessagesSocket } from "../model/messages-socket";
import { type MessageThreadViewModel, useMessageThreadViewModel } from "./use-message-thread-view-model";

/** Statuses whose booking page shows the thread. */
const SHOWN = new Set(["confirmed", "completed", "cancelled"]);

export type BookingMessagesViewModel = {
  show: boolean;
  heading: string;
  subtitle: string;
  thread: MessageThreadViewModel;
};

type BookingLike = { id: string; status: string } | null | undefined;

/** The traveller's thread with their host, on the booking page. */
export function useBookingMessagesViewModel(booking: BookingLike, hostName?: string | null): BookingMessagesViewModel {
  const show = !!booking && SHOWN.has(booking.status);
  const thread = useMessageThreadViewModel(booking?.id ?? null, show);
  useMessagesSocket(show);
  const host = hostName?.trim() || "your host";
  return {
    show,
    heading: "Messages",
    subtitle: `Ask ${host} anything about the day: where to meet, what to bring, a late arrival.`,
    thread,
  };
}
