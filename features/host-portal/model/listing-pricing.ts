import type {
  AddonUnit,
  ApiPricing,
  ApiRule,
  DraftAddon,
  DraftDiscount,
  DraftPricing,
  DraftTicket,
  GuestType,
  NewPricing,
  PricingChange,
  TicketUnit,
} from "./listing-pricing.types";

let counter = 0;
const newKey = () => `p${(counter += 1)}${Math.random().toString(36).slice(2, 6)}`;

export const TICKET_UNITS: { value: TicketUnit; label: string }[] = [
  { value: "per_person", label: "Per person" },
  { value: "per_booking", label: "Per group (flat)" },
  { value: "per_day", label: "Per person, per day" },
];
export const ADDON_UNITS: { value: AddonUnit; label: string }[] = [
  { value: "per_booking", label: "Per booking" },
  { value: "per_person", label: "Per person" },
];
export const GUEST_TYPES: { value: GuestType | ""; label: string }[] = [
  { value: "", label: "Any guest" },
  { value: "adult", label: "Adult" },
  { value: "child", label: "Child" },
  { value: "student", label: "Student" },
  { value: "other", label: "Other" },
];
/** Monday first, as itin counts days (0 is Monday). */
export const RULE_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const blankTicket = (over: Partial<DraftTicket> = {}): DraftTicket => ({
  key: newKey(),
  id: null,
  label: "",
  amount: "",
  unit: "per_person",
  guest: "",
  ...over,
});

export const blankAddon = (over: Partial<DraftAddon> = {}): DraftAddon => ({ key: newKey(), id: null, label: "", amount: "", unit: "per_booking", ...over });

export const blankDiscount = (over: Partial<DraftDiscount> = {}): DraftDiscount => ({
  key: newKey(),
  id: null,
  kind: "group",
  ticketKey: "",
  minGuests: "",
  percentOff: "",
  days: [],
  amount: "",
  ...over,
});

/** A new listing starts with the one ticket most hosts need. */
export const blankPricing = (): DraftPricing => ({
  tickets: [blankTicket({ label: "Adult", guest: "adult" })],
  addons: [],
  discounts: [],
});

/** The tickets for a draft saved when a listing had only a per-person price and a private group price. */
export function pricingFromLegacy(price: string, priv: string): DraftPricing {
  const tickets = [blankTicket({ label: "Adult", guest: "adult", amount: price })];
  if (Number(priv) > 0) tickets.push(blankTicket({ label: "Private group", unit: "per_booking", amount: priv }));
  return { tickets, addons: [], discounts: [] };
}

const asText = (value: string | number | null | undefined) => (value == null ? "" : String(Number(value)));

/** The pricing itin holds for a listing, as the builder edits it. Early-bird rules (events only)
 * and archived parts aren't offered, and are left as they are when saving. */
export function pricingFromApi({ prices = [], addons: apiAddons = [], rules = [] }: Partial<ApiPricing>): DraftPricing {
  const tickets = prices
    .filter((t) => t.is_active !== false)
    .map((t) => blankTicket({ id: t.id, label: t.label, amount: asText(t.amount), unit: t.pricing_unit, guest: t.guest_type ?? "" }));
  const keyOf = (id: string | null | undefined) => tickets.find((t) => t.id === id)?.key ?? "";
  const discounts = rules
    .filter((r) => r.is_active !== false && (r.kind === "group" || r.kind === "day_of_week"))
    .map((r) =>
      blankDiscount({
        id: r.id,
        kind: r.kind as "group" | "day_of_week",
        ticketKey: keyOf(r.experience_price_id),
        minGuests: asText(r.min_guests),
        percentOff: asText(r.percent_off),
        days: r.days_of_week ?? [],
        amount: asText(r.unit_amount),
      }),
    );
  const addons = apiAddons.filter((a) => a.is_active !== false).map((a) => blankAddon({ id: a.id, label: a.label, amount: asText(a.amount), unit: a.pricing_unit }));
  return { tickets: tickets.length ? tickets : blankPricing().tickets, addons, discounts };
}

export const ticketReady = (t: DraftTicket) => Boolean(t.label.trim() && Number(t.amount) > 0);
export const addonReady = (a: DraftAddon) => Boolean(a.label.trim() && Number(a.amount) > 0);

/** A group discount counts guests, so it needs a ticket charged per guest. */
export const countsGuests = (tickets: DraftTicket[]) => tickets.some((t) => t.unit !== "per_booking" && ticketReady(t));

export const groupReady = (d: DraftDiscount) => Number(d.minGuests) >= 2 && Number(d.percentOff) > 0 && Number(d.percentOff) <= 100;
export const dayRateReady = (d: DraftDiscount, tickets: DraftTicket[]) =>
  d.days.length > 0 && Number(d.amount) > 0 && tickets.some((t) => t.key === d.ticketKey && ticketReady(t));
export const discountReady = (d: DraftDiscount, tickets: DraftTicket[]) => (d.kind === "group" ? groupReady(d) : dayRateReady(d, tickets));

/** Listed to sell: at least one ticket with a name and a price. */
export const pricingReady = (p: DraftPricing) => p.tickets.some(ticketReady);

/** The ticket the earnings preview is worked from: the first charged per guest, else the first with a price. */
export function mainTicket(p: DraftPricing): DraftTicket | null {
  const ready = p.tickets.filter(ticketReady);
  return ready.find((t) => t.unit === "per_person") ?? ready.find((t) => t.unit === "per_day") ?? ready[0] ?? null;
}

const money = (value: string) => Number(value);

/** What `POST /experiences/` takes for a new listing's pricing. */
export function toNewPricing(p: DraftPricing): NewPricing {
  const tickets = p.tickets.filter(ticketReady);
  return {
    prices: tickets.map((t) => ({ label: t.label.trim(), amount: money(t.amount), pricing_unit: t.unit, guest_type: t.guest || null })),
    addons: p.addons.filter(addonReady).map((a) => ({ label: a.label.trim(), amount: money(a.amount), pricing_unit: a.unit })),
    price_rules: p.discounts
      .filter((d) => discountReady(d, p.tickets))
      .map((d) =>
        d.kind === "group"
          ? { kind: "group" as const, min_guests: Number(d.minGuests), percent_off: Number(d.percentOff) }
          : { kind: "day_of_week" as const, ticket_index: tickets.findIndex((t) => t.key === d.ticketKey), days_of_week: [...d.days].sort(), unit_amount: money(d.amount) },
      ),
  };
}

const ticketBody = (t: DraftTicket) => ({ label: t.label.trim(), amount: money(t.amount), pricing_unit: t.unit, guest_type: t.guest || null });
const addonBody = (a: DraftAddon) => ({ label: a.label.trim(), amount: money(a.amount), pricing_unit: a.unit });
const sameDays = (a: number[], b: number[]) => a.length === b.length && [...a].sort().every((d, i) => d === [...b].sort()[i]);

/** The calls that bring a saved listing's pricing in line with the draft: tickets first, since a
 * day-of-week rate points at one. Early-bird rules and archived parts are never touched. */
export function planPricingChanges(draft: DraftPricing, current: Partial<ApiPricing>): PricingChange[] {
  const saved: ApiPricing = { prices: current.prices ?? [], addons: current.addons ?? [], rules: current.rules ?? [] };
  const out: PricingChange[] = [];
  const savedTickets = saved.prices.filter((t) => t.is_active !== false);
  const savedRules = saved.rules.filter((r) => r.is_active !== false && (r.kind === "group" || r.kind === "day_of_week"));
  const keptTicketIds = new Set(draft.tickets.map((t) => t.id).filter(Boolean));

  // A rule goes when the host removed it, or its ticket changed (a rule can't be moved to another ticket).
  const keptRules = new Map<string, ApiRule>();
  for (const d of draft.discounts) {
    const rule = savedRules.find((r) => r.id === d.id);
    const ticketId = d.kind === "day_of_week" ? (draft.tickets.find((t) => t.key === d.ticketKey)?.id ?? null) : null;
    if (rule && discountReady(d, draft.tickets) && (rule.experience_price_id ?? null) === ticketId) keptRules.set(rule.id, rule);
  }
  for (const rule of savedRules) if (!keptRules.has(rule.id)) out.push({ op: "remove", part: "price-rules", id: rule.id });

  for (const t of draft.tickets) {
    if (!ticketReady(t)) continue;
    const was = savedTickets.find((s) => s.id === t.id);
    if (!t.id || !was) out.push({ op: "create", part: "prices", key: t.key, body: ticketBody(t) });
    else if (was.label !== t.label.trim() || Number(was.amount) !== money(t.amount) || was.pricing_unit !== t.unit || (was.guest_type ?? "") !== t.guest)
      out.push({ op: "update", part: "prices", id: t.id, body: ticketBody(t) });
  }
  for (const s of savedTickets) if (!keptTicketIds.has(s.id)) out.push({ op: "remove", part: "prices", id: s.id });

  const keptAddonIds = new Set(draft.addons.map((a) => a.id).filter(Boolean));
  for (const a of draft.addons) {
    if (!addonReady(a)) continue;
    const was = saved.addons.find((s) => s.id === a.id && s.is_active !== false);
    if (!a.id || !was) out.push({ op: "create", part: "addons", key: a.key, body: addonBody(a) });
    else if (was.label !== a.label.trim() || Number(was.amount) !== money(a.amount) || was.pricing_unit !== a.unit)
      out.push({ op: "update", part: "addons", id: a.id, body: addonBody(a) });
  }
  for (const s of saved.addons) if (s.is_active !== false && !keptAddonIds.has(s.id)) out.push({ op: "remove", part: "addons", id: s.id });

  for (const d of draft.discounts) {
    if (!discountReady(d, draft.tickets)) continue;
    const rule = d.id ? keptRules.get(d.id) : undefined;
    const changes = d.kind === "group" ? { min_guests: Number(d.minGuests), percent_off: Number(d.percentOff) } : { days_of_week: [...d.days].sort(), unit_amount: money(d.amount) };
    if (!rule) out.push({ op: "create", part: "price-rules", key: d.key, body: { kind: d.kind, ...changes }, ...(d.kind === "day_of_week" ? { ticketKey: d.ticketKey } : {}) });
    else if (
      (d.kind === "group" && (Number(rule.min_guests) !== Number(d.minGuests) || Number(rule.percent_off) !== Number(d.percentOff))) ||
      (d.kind === "day_of_week" && (Number(rule.unit_amount) !== money(d.amount) || !sameDays(rule.days_of_week ?? [], d.days)))
    )
      out.push({ op: "update", part: "price-rules", id: rule.id, body: changes });
  }
  return out;
}

/** "per person", "per group", "per person, per day" */
export const unitText = (unit: string | null | undefined) =>
  unit === "per_booking" ? "per group" : unit === "per_day" ? "per person, per day" : unit === "per_person" ? "per person" : "";
