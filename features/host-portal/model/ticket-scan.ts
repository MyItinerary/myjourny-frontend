/** What the check-in endpoint takes: the QR's signed token, or the code. */
export type TicketLookup = { token: string } | { code: string };

const JWT = /^[\w-]+\.[\w-]+\.[\w-]+$/;
const CODE = /^[0-9a-f]{8}$/i;

/** Reads a scanned QR or a typed code. MyJourny QRs hold a signed token;
 * anything else that isn't an 8-character code is not a ticket. */
export function ticketFromText(text: string): TicketLookup | null {
  const value = text.trim();
  if (JWT.test(value)) return { token: value };
  const code = value.replace(/^#/, "").replace(/\s|-/g, "");
  return CODE.test(code) ? { code: code.toUpperCase() } : null;
}

/** "AB12CD34": letters and numbers only, at most 8. */
export const tidyCode = (typed: string) => typed.replace(/[^0-9a-z]/gi, "").slice(0, 8).toUpperCase();
