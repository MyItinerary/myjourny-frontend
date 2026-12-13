import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DraftAddon, DraftDiscount, DraftTicket } from "../model/listing-pricing.types";
import type { PricingEditor } from "../view-model/use-host-listing-builder-view-model";
import { PricingEditorView } from "./host-builder-pricing-view";

let n = 0;
const blankTicket = (over: Partial<DraftTicket>): DraftTicket => ({ key: `t${(n += 1)}`, id: null, label: "", amount: "", unit: "per_person", guest: "", ...over });
const blankAddon = (over: Partial<DraftAddon>): DraftAddon => ({ key: `a${(n += 1)}`, id: null, label: "", amount: "", unit: "per_booking", ...over });
const blankDiscount = (over: Partial<DraftDiscount>): DraftDiscount => ({ key: `d${(n += 1)}`, id: null, kind: "group", ticketKey: "", minGuests: "", percentOff: "", days: [], amount: "", ...over });

const TICKET_UNITS = [
  { value: "per_person", label: "Per person" },
  { value: "per_booking", label: "Per group (flat)" },
  { value: "per_day", label: "Per person, per day" },
] as const;
const ADDON_UNITS = [
  { value: "per_booking", label: "Per booking" },
  { value: "per_person", label: "Per person" },
] as const;
const GUEST_TYPES = [
  { value: "", label: "Any guest" },
  { value: "adult", label: "Adult" },
  { value: "child", label: "Child" },
] as const;
const RULE_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const adult = blankTicket({ label: "Adult", amount: "10000", guest: "adult" });

const editor = (over: Partial<PricingEditor> = {}): PricingEditor => ({
  tickets: [adult],
  addons: [],
  discounts: [],
  units: { ticket: TICKET_UNITS as never, addon: ADDON_UNITS as never, guest: GUEST_TYPES as never, days: RULE_DAYS },
  canGroupDiscount: true,
  canDayRate: true,
  groupHint: null,
  dayRateHint: null,
  onTicket: vi.fn(),
  onAddTicket: vi.fn(),
  onRemoveTicket: vi.fn(),
  onAddon: vi.fn(),
  onAddAddon: vi.fn(),
  onRemoveAddon: vi.fn(),
  onDiscount: vi.fn(),
  onAddDiscount: vi.fn(),
  onRemoveDiscount: vi.fn(),
  onToggleDay: vi.fn(),
  ...over,
});

describe("tickets", () => {
  it("shows each ticket's name, price, how it is charged and who it is for, and reports edits", async () => {
    const onTicket = vi.fn();
    render(<PricingEditorView pricing={editor({ onTicket })} />);
    expect(screen.getByLabelText("Ticket 1 name")).toHaveValue("Adult");
    expect(screen.getByLabelText("Ticket 1 price")).toHaveValue("10000");
    expect(screen.getByLabelText("Ticket 1 charged")).toHaveValue("per_person");
    expect(screen.getByLabelText("Ticket 1 guest")).toHaveValue("adult");

    await userEvent.selectOptions(screen.getByLabelText("Ticket 1 charged"), "per_booking");
    expect(onTicket).toHaveBeenCalledWith(adult.key, { unit: "per_booking" });
    await userEvent.type(screen.getByLabelText("Ticket 1 price"), "a5");
    expect(onTicket).toHaveBeenLastCalledWith(adult.key, { amount: "100005" });
  });

  it("has no remove button for the only ticket, and one for each when there are two", async () => {
    const onRemoveTicket = vi.fn();
    const child = blankTicket({ label: "Child", amount: "5000" });
    const { rerender } = render(<PricingEditorView pricing={editor()} />);
    expect(screen.queryByRole("button", { name: /Remove ticket/ })).not.toBeInTheDocument();
    rerender(<PricingEditorView pricing={editor({ tickets: [adult, child], onRemoveTicket })} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove ticket 2" }));
    expect(onRemoveTicket).toHaveBeenCalledWith(child.key);
  });

  it("adds a ticket", async () => {
    const onAddTicket = vi.fn();
    render(<PricingEditorView pricing={editor({ onAddTicket })} />);
    await userEvent.click(screen.getByRole("button", { name: "Add a ticket" }));
    expect(onAddTicket).toHaveBeenCalled();
  });
});

describe("add-ons", () => {
  it("lists them with a price and how they are charged, and removes one", async () => {
    const lunch = blankAddon({ label: "Lunch", amount: "3000", unit: "per_person" });
    const onRemoveAddon = vi.fn();
    render(<PricingEditorView pricing={editor({ addons: [lunch], onRemoveAddon })} />);
    const group = screen.getByRole("group", { name: "Add-on 1" });
    expect(within(group).getByLabelText("Add-on 1 name")).toHaveValue("Lunch");
    expect(within(group).getByLabelText("Add-on 1 charged")).toHaveValue("per_person");
    await userEvent.click(screen.getByRole("button", { name: "Remove add-on 1" }));
    expect(onRemoveAddon).toHaveBeenCalledWith(lunch.key);
  });
});

describe("discounts", () => {
  it("edits a group discount's guests and percentage", async () => {
    const group = blankDiscount({ kind: "group", minGuests: "4", percentOff: "10" });
    const onDiscount = vi.fn();
    render(<PricingEditorView pricing={editor({ discounts: [group], onDiscount })} />);
    expect(screen.getByLabelText("Discount 1 from guests")).toHaveValue("4");
    await userEvent.type(screen.getByLabelText("Discount 1 percent off"), "5");
    expect(onDiscount).toHaveBeenLastCalledWith(group.key, { percentOff: "105" });
  });

  it("shows a day rate's days, ticket and price, and toggles a day", async () => {
    const rate = blankDiscount({ kind: "day_of_week", ticketKey: adult.key, days: [5], amount: "12000" });
    const onToggleDay = vi.fn();
    render(<PricingEditorView pricing={editor({ discounts: [rate], onToggleDay })} />);
    expect(screen.getByRole("button", { name: "Sat" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Discount 1 ticket")).toHaveValue(adult.key);
    expect(screen.getByLabelText("Discount 1 price")).toHaveValue("12000");
    await userEvent.click(screen.getByRole("button", { name: "Sun" }));
    expect(onToggleDay).toHaveBeenCalledWith(rate.key, 6);
  });

  it("offers each kind only when it can work, and says what's missing", async () => {
    const onAddDiscount = vi.fn();
    const { rerender } = render(<PricingEditorView pricing={editor({ onAddDiscount })} />);
    await userEvent.click(screen.getByRole("button", { name: "Add a group discount" }));
    await userEvent.click(screen.getByRole("button", { name: "Add a day rate" }));
    expect(onAddDiscount.mock.calls).toEqual([["group"], ["day_of_week"]]);

    rerender(<PricingEditorView pricing={editor({ canGroupDiscount: false, canDayRate: false, groupHint: "Add a ticket charged per person first.", dayRateHint: "Day rates are for experiences that repeat." })} />);
    expect(screen.queryByRole("button", { name: "Add a group discount" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add a day rate" })).not.toBeInTheDocument();
    expect(screen.getByText(/charged per person first/)).toBeInTheDocument();
    expect(screen.getByText(/experiences that repeat/)).toBeInTheDocument();
  });
});
