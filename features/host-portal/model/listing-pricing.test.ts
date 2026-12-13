import { describe, expect, it } from "vitest";

import {
  blankAddon,
  blankDiscount,
  blankPricing,
  blankTicket,
  countsGuests,
  mainTicket,
  planPricingChanges,
  pricingFromApi,
  pricingFromLegacy,
  pricingReady,
  toNewPricing,
  unitText,
} from "./listing-pricing";
import type { ApiPricing, DraftPricing } from "./listing-pricing.types";

const adult = blankTicket({ label: "Adult", amount: "10000", guest: "adult" });
const priced = (over: Partial<DraftPricing> = {}): DraftPricing => ({ tickets: [adult], addons: [], discounts: [], ...over });

describe("a new listing's pricing", () => {
  it("starts with one empty Adult ticket, per person", () => {
    const p = blankPricing();
    expect(p.tickets).toHaveLength(1);
    expect(p.tickets[0]).toMatchObject({ label: "Adult", unit: "per_person", guest: "adult", amount: "" });
    expect(pricingReady(p)).toBe(false);
  });

  it("is ready once one ticket has a name and a price above zero", () => {
    expect(pricingReady(priced())).toBe(true);
    expect(pricingReady(priced({ tickets: [blankTicket({ label: "Adult", amount: "0" })] }))).toBe(false);
    expect(pricingReady(priced({ tickets: [blankTicket({ amount: "5000" })] }))).toBe(false);
  });

  it("works the earnings preview from the first ticket charged per guest", () => {
    const flat = blankTicket({ label: "Private group", amount: "50000", unit: "per_booking" });
    expect(mainTicket(priced({ tickets: [flat, adult] }))?.label).toBe("Adult");
    expect(mainTicket(priced({ tickets: [flat] }))?.label).toBe("Private group");
    expect(mainTicket(blankPricing())).toBeNull();
  });

  it("counts guests only when a ticket is charged per guest", () => {
    expect(countsGuests([adult])).toBe(true);
    expect(countsGuests([blankTicket({ label: "Group", amount: "9", unit: "per_booking" })])).toBe(false);
  });
});

describe("pricing from an old draft", () => {
  it("turns a per-person price and a private group price into two tickets", () => {
    const p = pricingFromLegacy("12000", "60000");
    expect(p.tickets.map((t) => [t.label, t.amount, t.unit])).toEqual([
      ["Adult", "12000", "per_person"],
      ["Private group", "60000", "per_booking"],
    ]);
  });

  it("makes only the Adult ticket when there was no private price", () => {
    expect(pricingFromLegacy("12000", "").tickets).toHaveLength(1);
    expect(pricingFromLegacy("", "").tickets[0].amount).toBe("");
  });
});

const API: ApiPricing = {
  prices: [
    { id: "t1", label: "Adult", amount: "10000.00", pricing_unit: "per_person", guest_type: "adult" },
    { id: "t2", label: "Child", amount: "5000.00", pricing_unit: "per_person", guest_type: "child" },
    { id: "old", label: "Archived", amount: "1.00", pricing_unit: "per_person", is_active: false },
  ],
  addons: [{ id: "a1", label: "Lunch", amount: "3000.00", pricing_unit: "per_person" }],
  rules: [
    { id: "r1", kind: "group", min_guests: 4, percent_off: "10.00" },
    { id: "r2", kind: "day_of_week", experience_price_id: "t1", unit_amount: "12000.00", days_of_week: [5, 6] },
    { id: "r3", kind: "early_bird", unit_amount: "8000.00" },
  ],
};

describe("pricing from itin", () => {
  it("reads active tickets, add-ons and group or day-of-week rules, and skips archived parts and early-bird", () => {
    const p = pricingFromApi(API);
    expect(p.tickets.map((t) => [t.id, t.label, t.amount, t.guest])).toEqual([
      ["t1", "Adult", "10000", "adult"],
      ["t2", "Child", "5000", "child"],
    ]);
    expect(p.addons).toMatchObject([{ id: "a1", label: "Lunch", amount: "3000", unit: "per_person" }]);
    expect(p.discounts).toMatchObject([
      { id: "r1", kind: "group", minGuests: "4", percentOff: "10" },
      { id: "r2", kind: "day_of_week", amount: "12000", days: [5, 6], ticketKey: p.tickets[0].key },
    ]);
  });

  it("gives a listing with no tickets the starting Adult row", () => {
    expect(pricingFromApi({ prices: [], addons: [], rules: [] }).tickets).toHaveLength(1);
  });
});

describe("what a new listing sends", () => {
  it("lists tickets, add-ons and discounts, naming a day rate's ticket by position and leaving out unfinished rows", () => {
    const child = blankTicket({ label: "Child", amount: "5000", guest: "child" });
    const p: DraftPricing = {
      tickets: [blankTicket({ label: "Draft row" }), adult, child],
      addons: [blankAddon({ label: "Lunch", amount: "3000", unit: "per_person" }), blankAddon({ label: "No price" })],
      discounts: [
        blankDiscount({ kind: "group", minGuests: "4", percentOff: "10" }),
        blankDiscount({ kind: "day_of_week", ticketKey: child.key, days: [6, 5], amount: "6000" }),
        blankDiscount({ kind: "group", minGuests: "1", percentOff: "10" }),
        blankDiscount({ kind: "day_of_week", ticketKey: "gone", days: [1], amount: "1" }),
      ],
    };
    expect(toNewPricing(p)).toEqual({
      prices: [
        { label: "Adult", amount: 10000, pricing_unit: "per_person", guest_type: "adult" },
        { label: "Child", amount: 5000, pricing_unit: "per_person", guest_type: "child" },
      ],
      addons: [{ label: "Lunch", amount: 3000, pricing_unit: "per_person" }],
      price_rules: [
        { kind: "group", min_guests: 4, percent_off: 10 },
        { kind: "day_of_week", ticket_index: 1, days_of_week: [5, 6], unit_amount: 6000 },
      ],
    });
  });
});

describe("what editing a saved listing changes", () => {
  it("changes nothing when nothing was edited", () => {
    expect(planPricingChanges(pricingFromApi(API), API)).toEqual([]);
  });

  it("updates only the ticket, add-on and discount that changed, by id", () => {
    const p = pricingFromApi(API);
    p.tickets[1].amount = "6000";
    p.addons[0].label = "Packed lunch";
    p.discounts[0].percentOff = "15";
    expect(planPricingChanges(p, API)).toEqual([
      { op: "update", part: "prices", id: "t2", body: { label: "Child", amount: 6000, pricing_unit: "per_person", guest_type: "child" } },
      { op: "update", part: "addons", id: "a1", body: { label: "Packed lunch", amount: 3000, pricing_unit: "per_person" } },
      { op: "update", part: "price-rules", id: "r1", body: { min_guests: 4, percent_off: 15 } },
    ]);
  });

  it("adds a new ticket, and removes one the host took out along with the rule that was on it", () => {
    const p = pricingFromApi(API);
    const [removed] = p.tickets.splice(0, 1);
    p.discounts = p.discounts.filter((d) => d.ticketKey !== removed.key);
    p.tickets.push(blankTicket({ label: "Student", amount: "4000", guest: "student" }));
    const plan = planPricingChanges(p, API);
    expect(plan[0]).toEqual({ op: "remove", part: "price-rules", id: "r2" });
    expect(plan).toContainEqual({ op: "remove", part: "prices", id: "t1" });
    expect(plan).toContainEqual(expect.objectContaining({ op: "create", part: "prices", body: expect.objectContaining({ label: "Student" }) }));
    expect(plan.findIndex((c) => c.op === "remove" && c.part === "price-rules")).toBeLessThan(plan.findIndex((c) => c.op === "remove" && c.part === "prices"));
  });

  it("replaces a day rate that moved to another ticket, since a rule can't change ticket", () => {
    const p = pricingFromApi(API);
    p.discounts[1].ticketKey = p.tickets[1].key;
    const plan = planPricingChanges(p, API);
    expect(plan).toContainEqual({ op: "remove", part: "price-rules", id: "r2" });
    expect(plan).toContainEqual({
      op: "create",
      part: "price-rules",
      key: p.discounts[1].key,
      ticketKey: p.tickets[1].key,
      body: { kind: "day_of_week", days_of_week: [5, 6], unit_amount: 12000 },
    });
  });

  it("never touches early-bird rules or archived tickets, and keeps a ticket the host blanked rather than deleting it", () => {
    const p = pricingFromApi(API);
    p.tickets[1].amount = "";
    const plan = planPricingChanges(p, API);
    expect(plan).toEqual([]);
    expect(JSON.stringify(plan)).not.toContain("r3");
  });
});

describe("unitText", () => {
  it("words each unit", () => {
    expect(unitText("per_person")).toBe("per person");
    expect(unitText("per_booking")).toBe("per group");
    expect(unitText("per_day")).toBe("per person, per day");
    expect(unitText(null)).toBe("");
  });
});
