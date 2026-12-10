import { QRCodeSVG } from "qrcode.react";

import type { BookingTicketViewModel } from "../view-model/use-booking-ticket-view-model";

/** The ticket card on a booking page: the QR, the code under it, and a line on what to do. */
export function BookingTicketView({ ticket, note }: BookingTicketViewModel) {
  if (!ticket) return null;
  return (
    <section aria-labelledby="ticket-heading" className="mt-8 rounded-2xl border border-border p-6">
      <h2 id="ticket-heading" className="font-sans text-lg font-bold text-[#130404]">
        Your ticket
      </h2>
      <div className="mt-4 flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:gap-6 sm:text-left">
        {ticket.state === "ready" ? (
          <div className="rounded-xl bg-white p-3 shadow-[inset_0_0_0_1px_#E7E7E7]">
            <QRCodeSVG value={ticket.token} size={168} level="M" role="img" aria-label={`Ticket QR code for booking ${ticket.code}`} />
          </div>
        ) : (
          <span
            className={
              ticket.state === "checked-in"
                ? "rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-800"
                : "rounded-full bg-[#FFF1F2] px-3 py-1 text-sm font-medium text-[#B4001F]"
            }
          >
            {ticket.state === "checked-in" ? "Checked in" : "Marked as no-show"}
          </span>
        )}
        <div>
          <p className="text-sm text-[#6F6B72]">Booking code</p>
          <p className="font-mono text-xl font-semibold tracking-[0.14em] text-[#130404]">{ticket.code}</p>
          <p className="mt-2 max-w-[340px] text-sm text-pretty text-[#6F6B72]">{note}</p>
        </div>
      </div>
    </section>
  );
}
