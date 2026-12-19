import type { BookingMessagesViewModel } from "../view-model/use-booking-messages-view-model";
import { MessageThreadView } from "./message-thread-view";

// The thread with the host, as a card on the traveller's booking page.
export function BookingMessagesView({ show, heading, subtitle, thread }: BookingMessagesViewModel) {
  if (!show) return null;
  return (
    <section id="messages" aria-labelledby="messages-heading" className="mt-8 scroll-mt-24 rounded-2xl border border-border p-6">
      <h2 id="messages-heading" className="font-sans text-lg font-bold text-[#130404]">
        {heading}
      </h2>
      <p className="mt-1 text-sm text-[#6F6B72]">{subtitle}</p>
      <MessageThreadView {...thread} className="mt-2 max-h-[480px]" />
    </section>
  );
}
