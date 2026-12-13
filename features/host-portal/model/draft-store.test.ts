import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fromStored, useListingDraft, useSampleDraft } from "./draft-store";
import { SAMPLE_DRAFT } from "./sample-listing-draft";

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  window.localStorage.clear();
  const { result } = renderHook(() => useListingDraft());
  act(() => result.current.clear());
});

describe("useListingDraft", () => {
  it("starts blank", () => {
    const { result } = renderHook(() => useListingDraft());
    expect(result.current.draft.title).toBe("");
    expect(result.current.draft.city).toBe("Lagos");
  });

  it("keeps every change on this computer and shares it between screens", () => {
    const a = renderHook(() => useListingDraft());
    const b = renderHook(() => useListingDraft());

    act(() => a.result.current.update((d) => ({ ...d, title: "Lagos Island Photowalk" })));

    expect(b.result.current.draft.title).toBe("Lagos Island Photowalk");
    expect(JSON.parse(window.localStorage.getItem("myjourny:host-listing-draft") ?? "{}").title).toBe("Lagos Island Photowalk");
  });

  it("clears the draft", () => {
    const { result } = renderHook(() => useListingDraft());
    act(() => result.current.update((d) => ({ ...d, title: "x" })));
    act(() => result.current.clear());
    expect(result.current.draft.title).toBe("");
  });

  it("keeps the latest edit in memory when the browser won't save it, then saves once it can", () => {
    const { result } = renderHook(() => useListingDraft());
    act(() => result.current.update((d) => ({ ...d, title: "Lekki Market Walk" })));

    // Storage is full: the old draft can still be read, but nothing new saves.
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => result.current.update((d) => ({ ...d, title: "Lekki Market Food Walk" })));
    act(() => result.current.update((d) => ({ ...d, city: "Abuja" })));

    expect(result.current.draft.title).toBe("Lekki Market Food Walk");
    expect(result.current.draft.city).toBe("Abuja");

    setItem.mockRestore();
    act(() => result.current.update((d) => ({ ...d, hook: "Street food by the lagoon" })));
    const saved = JSON.parse(window.localStorage.getItem("myjourny:host-listing-draft") ?? "{}");
    expect(saved).toMatchObject({ title: "Lekki Market Food Walk", city: "Abuja", hook: "Street food by the lagoon" });
  });

  it("ignores a damaged saved draft", () => {
    window.localStorage.setItem("myjourny:host-listing-draft", "{nope");
    const { result } = renderHook(() => useListingDraft());
    expect(result.current.draft.title).toBe("");
  });
});

describe("a saved experience being edited", () => {
  const stored = (key: string) => JSON.parse(window.localStorage.getItem(key) ?? "null");

  it("has its own slot, so it never overwrites the new experience or another one", () => {
    const fresh = renderHook(() => useListingDraft());
    act(() => fresh.result.current.update((d) => ({ ...d, title: "Half written" })));
    const first = renderHook(() => useListingDraft("a"));
    act(() => first.result.current.load({ ...first.result.current.draft, editingId: "a", title: "Saved A" }));
    act(() => first.result.current.update((d) => ({ ...d, title: "A, changed" })));
    const second = renderHook(() => useListingDraft("b"));
    act(() => second.result.current.load({ ...second.result.current.draft, editingId: "b", title: "Saved B" }));

    expect(fresh.result.current.draft.title).toBe("Half written");
    expect(first.result.current.draft.title).toBe("A, changed");
    expect(second.result.current.draft.title).toBe("Saved B");

    act(() => first.result.current.clear());
    expect(fresh.result.current.draft.title).toBe("Half written");
    expect(stored("myjourny:host-listing-draft:a")).toBeNull();
  });

  it("isn't kept until something changes, so the next visit fetches it again", () => {
    const visit = renderHook(() => useListingDraft("c"));
    act(() => visit.result.current.load({ ...visit.result.current.draft, editingId: "c", title: "Saved C" }));
    expect(visit.result.current.draft.title).toBe("Saved C");
    expect(stored("myjourny:host-listing-draft:c")).toBeNull();
    visit.unmount();
    expect(renderHook(() => useListingDraft("c")).result.current.draft.editingId).toBeNull();
  });

  it("moves an edit left in the old shared slot to its own", () => {
    window.localStorage.setItem("myjourny:host-listing-draft", JSON.stringify({ editingId: "d", title: "Unsent change" }));
    expect(renderHook(() => useListingDraft()).result.current.draft.title).toBe("");
    expect(renderHook(() => useListingDraft("d")).result.current.draft.title).toBe("Unsent change");
  });
});

describe("useSampleDraft", () => {
  it("holds the sample in memory, never in storage, and clearing puts the sample back", () => {
    const { result } = renderHook(() => useSampleDraft());
    expect(result.current.draft).toBe(SAMPLE_DRAFT);

    act(() => result.current.update((d) => ({ ...d, title: "Tried something" })));
    expect(result.current.draft.title).toBe("Tried something");
    expect(window.localStorage.getItem("myjourny:host-listing-draft")).toBeNull();

    act(() => result.current.clear());
    expect(result.current.draft).toBe(SAMPLE_DRAFT);
  });
});

describe("fromStored", () => {
  it("brings a draft saved with one category and one landmark into the current shape", () => {
    const d = fromStored({ title: "Walk", cat: "Art & creativity", sub: "Photography walk", landmark: "Freedom Park", lat: 6.45, lng: 3.39 });
    expect(d).toMatchObject({ title: "Walk", cats: ["Art & creativity"], subs: ["Photography walk"], locations: [{ name: "Freedom Park", lat: 6.45, lng: 3.39 }] });
    expect(d).not.toHaveProperty("cat");
    expect(d).not.toHaveProperty("landmark");
  });

  it("drops what's left from when template steps had to be ticked", () => {
    const d = fromStored({ title: "Walk", template: "Golden hour portrait walk", prefilled: [1], checked: [] } as never);
    expect(d).not.toHaveProperty("template");
    expect(d).not.toHaveProperty("prefilled");
    expect(d).not.toHaveProperty("checked");
  });

  it("turns a draft saved with a per-person price and a private group price into tickets", () => {
    const d = fromStored({ title: "Walk", price: "12000", priv: "60000" });
    expect(d.pricing.tickets.map((t) => [t.label, t.amount, t.unit])).toEqual([
      ["Adult", "12000", "per_person"],
      ["Private group", "60000", "per_booking"],
    ]);
    expect(d).not.toHaveProperty("price");
    expect(d).not.toHaveProperty("priv");
  });

  it("keeps the tickets of a current draft, and starts a draft with no price on one empty Adult ticket", () => {
    expect(fromStored({ pricing: { tickets: [], addons: [], discounts: [] }, price: "5" } as never).pricing.tickets).toEqual([]);
    expect(fromStored({ title: "Walk" }).pricing.tickets).toMatchObject([{ label: "Adult", amount: "" }]);
  });

  it("leaves a current draft as it is", () => {
    expect(fromStored({ cats: ["Water activity"], locations: [] })).toMatchObject({ cats: ["Water activity"], locations: [] });
  });
});
