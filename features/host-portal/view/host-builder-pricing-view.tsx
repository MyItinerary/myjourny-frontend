import { Plus, X } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { PricingEditor } from "../view-model/use-host-listing-builder-view-model";
import { inputClass, Pill } from "./host-builder-parts";

const numeric = (value: string) => value.replace(/[^\d]/g, "");
const selectClass = `${inputClass} h-11 text-sm`;

function Card({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="mb-[26px]">
      <h3 className="text-base font-medium text-[#333134]">{title}</h3>
      <p className="mt-1 mb-3 text-[13px] leading-normal text-[#6F6B72]">{sub}</p>
      {children}
    </section>
  );
}

function Money({ label, value, placeholder, onChange }: { label: string; value: string; placeholder: string; onChange: (value: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-[11px] left-3 text-sm text-[#6F6B72]">₦</span>
      <input aria-label={label} inputMode="numeric" value={value} placeholder={placeholder} onChange={(e) => onChange(numeric(e.target.value))} className={`${selectClass} pl-7`} />
    </div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6F6B72] hover:bg-[#F4F2EE]"
    >
      <X className="size-4" />
    </button>
  );
}

function AddButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mt-3 flex cursor-pointer items-center gap-1.5 text-sm font-medium text-[#F5032D]">
      <Plus className="size-4" />
      {children}
    </button>
  );
}

const row = "mb-3 rounded-xl bg-white p-3 shadow-[inset_0_0_0_1px_#E7E7E7]";

/** Ticket types, add-ons and discounts: what a guest can buy, and for how much. */
export function PricingEditorView({ pricing }: { pricing: PricingEditor }) {
  const { tickets, addons, discounts, units } = pricing;
  return (
    <div>
      <Card title="Tickets" sub="Each ticket is something a guest can book, like an adult place or a private group. Guests pick one or more when they book.">
        {tickets.map((t, i) => (
          <div key={t.key} className={row} role="group" aria-label={`Ticket ${i + 1}`}>
            <div className="flex items-center gap-2">
              <input aria-label={`Ticket ${i + 1} name`} value={t.label} maxLength={60} placeholder="Adult" onChange={(e) => pricing.onTicket(t.key, { label: e.target.value })} className={cn(selectClass, "min-w-0 flex-1")} />
              {tickets.length > 1 && <RemoveButton label={`Remove ticket ${i + 1}`} onClick={() => pricing.onRemoveTicket(t.key)} />}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <div className="min-w-[120px] flex-1">
                <Money label={`Ticket ${i + 1} price`} value={t.amount} placeholder="10,000" onChange={(amount) => pricing.onTicket(t.key, { amount })} />
              </div>
              <select aria-label={`Ticket ${i + 1} charged`} value={t.unit} onChange={(e) => pricing.onTicket(t.key, { unit: e.target.value as typeof t.unit })} className={cn(selectClass, "min-w-[150px] flex-1")}>
                {units.ticket.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
              <select aria-label={`Ticket ${i + 1} guest`} value={t.guest} onChange={(e) => pricing.onTicket(t.key, { guest: e.target.value as typeof t.guest })} className={cn(selectClass, "min-w-[120px] flex-1")}>
                {units.guest.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
        <AddButton onClick={pricing.onAddTicket}>Add a ticket</AddButton>
      </Card>

      <Card title="Add-ons (optional)" sub="Extras guests can add at checkout, like a meal or photos.">
        {addons.map((a, i) => (
          <div key={a.key} className={cn(row, "flex flex-wrap items-center gap-2")} role="group" aria-label={`Add-on ${i + 1}`}>
            <input aria-label={`Add-on ${i + 1} name`} value={a.label} maxLength={60} placeholder="Lunch" onChange={(e) => pricing.onAddon(a.key, { label: e.target.value })} className={cn(selectClass, "min-w-[140px] flex-1")} />
            <div className="min-w-[110px] flex-1">
              <Money label={`Add-on ${i + 1} price`} value={a.amount} placeholder="3,000" onChange={(amount) => pricing.onAddon(a.key, { amount })} />
            </div>
            <select aria-label={`Add-on ${i + 1} charged`} value={a.unit} onChange={(e) => pricing.onAddon(a.key, { unit: e.target.value as typeof a.unit })} className={cn(selectClass, "min-w-[130px] flex-1")}>
              {units.addon.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
            <RemoveButton label={`Remove add-on ${i + 1}`} onClick={() => pricing.onRemoveAddon(a.key)} />
          </div>
        ))}
        <AddButton onClick={pricing.onAddAddon}>Add an add-on</AddButton>
      </Card>

      <Card title="Discounts (optional)" sub="A group discount takes a percentage off once enough guests book. A day rate replaces a ticket's price on the days you pick. Guests get the single biggest discount they qualify for.">
        {discounts.map((d, i) => (
          <div key={d.key} className={row} role="group" aria-label={`Discount ${i + 1}`}>
            <div className="flex items-center gap-2">
              <span className="flex-1 text-sm font-medium">{d.kind === "group" ? "Group discount" : "Day rate"}</span>
              <RemoveButton label={`Remove discount ${i + 1}`} onClick={() => pricing.onRemoveDiscount(d.key)} />
            </div>
            {d.kind === "group" ? (
              <div className="mt-2 flex gap-2">
                <input aria-label={`Discount ${i + 1} from guests`} inputMode="numeric" value={d.minGuests} placeholder="From guests, e.g. 4" onChange={(e) => pricing.onDiscount(d.key, { minGuests: numeric(e.target.value) })} className={cn(selectClass, "flex-1")} />
                <input aria-label={`Discount ${i + 1} percent off`} inputMode="numeric" value={d.percentOff} placeholder="% off, e.g. 10" onChange={(e) => pricing.onDiscount(d.key, { percentOff: numeric(e.target.value) })} className={cn(selectClass, "flex-1")} />
              </div>
            ) : (
              <div className="mt-2">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {units.days.map((day, n) => (
                    <Pill key={day} on={d.days.includes(n)} onClick={() => pricing.onToggleDay(d.key, n)} className="h-9 w-11 rounded-xl px-0">
                      {day}
                    </Pill>
                  ))}
                </div>
                <div className="flex gap-2">
                  <select aria-label={`Discount ${i + 1} ticket`} value={d.ticketKey} onChange={(e) => pricing.onDiscount(d.key, { ticketKey: e.target.value })} className={cn(selectClass, "flex-1")}>
                    <option value="">Pick a ticket</option>
                    {tickets.map((t, n) => (
                      <option key={t.key} value={t.key}>
                        {t.label.trim() || `Ticket ${n + 1}`}
                      </option>
                    ))}
                  </select>
                  <div className="flex-1">
                    <Money label={`Discount ${i + 1} price`} value={d.amount} placeholder="Price on those days" onChange={(amount) => pricing.onDiscount(d.key, { amount })} />
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
        <div className="flex flex-wrap gap-x-6">
          {pricing.canGroupDiscount && <AddButton onClick={() => pricing.onAddDiscount("group")}>Add a group discount</AddButton>}
          {pricing.canDayRate && <AddButton onClick={() => pricing.onAddDiscount("day_of_week")}>Add a day rate</AddButton>}
        </div>
        {(pricing.groupHint || pricing.dayRateHint) && <p className="mt-2 text-xs text-[#6F6B72]">{[pricing.groupHint, pricing.dayRateHint].filter(Boolean).join(" ")}</p>}
      </Card>
    </div>
  );
}
