import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { http, HttpResponse } from "msw";

import { apiUrl } from "@/test/msw/handlers";
import { builderHandlers, CLOUDINARY, FREEDOM_PARK } from "@/test/msw/host-builder";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import type { HostAccess } from "../model/host-access";
import { useListingDraft, useSampleDraft } from "../model/draft-store";
import { useHostListingBuilderViewModel } from "./use-host-listing-builder-view-model";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), id: null as string | null, template: null as string | null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () =>
    new URLSearchParams({ ...(nav.id ? { id: nav.id } : {}), ...(nav.template ? { template: nav.template } : {}) }),
}));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const access = vi.hoisted(() => ({ current: "approved" as HostAccess }));
vi.mock("../model/host-access", () => ({ useHostAccess: () => access.current }));

beforeEach(() => {
  window.localStorage.clear();
  const store = renderHook(() => useListingDraft());
  act(() => store.result.current.clear());
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.id = null;
  nav.template = null;
  access.current = "approved";
  [toast, toast.info, toast.success, toast.error].forEach((fn) => fn.mockReset());
  server.use(...builderHandlers());
});

const render = () => renderHookWithProviders(() => useHostListingBuilderViewModel());

/** n distinct words. */
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
const LONG = words(500);
/** Step 1 written, so the host can move on from it. */
function writeBasics(r: ReturnType<typeof useHostListingBuilderViewModel>) {
  r.onField("title", "Lagoon kayak");
  r.onField("hook", "Paddle at sunrise.");
  r.onField("desc", LONG);
}
/** Steps 1 and 2 filled in, so the host can go anywhere. */
function writeRequired(r: ReturnType<typeof useHostListingBuilderViewModel>) {
  writeBasics(r);
  r.onField("cats", ["Art & creativity"]);
  r.onField("subs", ["Photography walk"]);
  r.onField("tags", ["Walking"]);
}

describe("the step navigator", () => {
  it("flags a section left unfinished, and keeps review locked", () => {
    const { result } = render();
    expect(result.current.steps[0].attention).toBeNull();
    expect(result.current.steps[10]).toMatchObject({ locked: true, sub: "Finish the required steps" });
    expect(result.current.steps[8]).toMatchObject({ label: "Reviews", locked: false, attention: null });
    act(() => writeRequired(result.current));
    act(() => result.current.onNext());
    expect(result.current.stepBar).toMatchObject({ eyebrow: "Step 2 of 11", title: "Category and tags", canPrev: true, canNext: true });
    act(() => result.current.onNext());
    expect(result.current.step).toBe(3);
    // Going back from an unfinished step flags it.
    act(() => result.current.onBack());
    expect(result.current.steps[0].attention).toBeNull();
    expect(result.current.steps[2].attention).toBe("A location on the map");
    expect(result.current.steps[4].attention).toBeNull();
  });

  it("moves with Alt+Up and Alt+Down, and closes the sheet on a jump", () => {
    const { result } = render();
    act(() => writeRequired(result.current));
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true })));
    expect(result.current.step).toBe(2);
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true })));
    expect(result.current.step).toBe(1);
    act(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" })));
    expect(result.current.step).toBe(1);
    act(() => result.current.sheet.onToggle());
    expect(result.current.sheet.open).toBe(true);
    act(() => result.current.onStep(4));
    expect(result.current.sheet.open).toBe(false);
  });
});

describe("how guests book", () => {
  it("asks no cancellation terms on this step: a new draft follows our 24-hour policy", () => {
    const { result } = render();
    expect(result.current.booking).not.toHaveProperty("tiers");
    expect(result.current.draft).toMatchObject({ refund: "full_refund_until", refundHours: "24" });
    expect(result.current.steps[9].done).toBe(false);
    act(() => result.current.booking.onType("request"));
    expect(result.current.steps[9].done).toBe(true);
  });
});

describe("if a guest cancels", () => {
  const picked = (r: ReturnType<typeof useHostListingBuilderViewModel>) => r.cancellation.notices.filter((n) => n.selected).map((n) => n.hours);

  it("offers 24 hours or longer, with our 24 hours picked on a new draft", () => {
    const { result } = render();
    expect(result.current.cancellation.notices.map((n) => n.hours)).toEqual([24, 48, 72, 168]);
    expect(picked(result.current)).toEqual([24]);
    expect(result.current.cancellation.teamNote).toBeNull();
  });

  it("saves the notice the guide picks", () => {
    const { result } = render();
    act(() => result.current.cancellation.notices[3].onPick());
    expect(result.current.draft).toMatchObject({ refund: "full_refund_until", refundHours: "168" });
    expect(picked(result.current)).toEqual([168]);
  });

  it("shows a longer notice the listing already has, and treats a shorter one as 24 hours", () => {
    const { result } = render();
    act(() => result.current.onField("refundHours", "96"));
    expect(result.current.cancellation.notices.map((n) => n.hours)).toEqual([24, 48, 72, 96, 168]);
    expect(picked(result.current)).toEqual([96]);
    act(() => result.current.onField("refundHours", "6"));
    expect(picked(result.current)).toEqual([24]);
  });

  it("shows our 24 hours as picked for a listing with no refund policy saved, since saving it sets 24 hours", () => {
    const { result } = render();
    act(() => result.current.onField("refund", ""));
    expect(picked(result.current)).toEqual([24]);
    expect(result.current.cancellation.teamNote).toBeNull();
  });

  it("says when our team set the policy, picks nothing, and lets a pick replace it", () => {
    const { result } = render();
    act(() => result.current.onField("refund", "custom"));
    expect(result.current.cancellation.teamNote).toMatch(/policy our team set/);
    expect(picked(result.current)).toEqual([]);
    act(() => result.current.onField("refund", "non_refundable"));
    expect(result.current.cancellation.teamNote).toMatch(/set to no refunds/);
    act(() => result.current.cancellation.notices[1].onPick());
    expect(result.current.draft).toMatchObject({ refund: "full_refund_until", refundHours: "48" });
    expect(result.current.cancellation.teamNote).toBeNull();
  });

  it("breaks down each step for the review, with a way back to edit it", () => {
    const { result } = render();
    act(() => writeRequired(result.current));
    expect(result.current.review.map((r) => r.label)).toEqual([
      "Title and description", "Category and tags", "Location", "Date and time", "Group size and price",
      "What's included", "Requirements and safety", "Photos", "Reviews", "How guests book",
    ]);
    expect(result.current.review[0]).toMatchObject({ ok: true, optional: false });
    expect(result.current.review[0].rows).toEqual([
      { label: "Title", value: "Lagoon kayak" },
      { label: "Short description", value: "Paddle at sunrise." },
      { label: "Long description", value: "500 words" },
    ]);
    expect(result.current.review[2].ok).toBe(false);
    expect(result.current.review[8]).toMatchObject({ ok: true, optional: true });
    act(() => result.current.review[1].onEdit());
    expect(result.current.step).toBe(2);
  });

  it("remembers the booking type for the session", () => {
    const { result } = render();
    act(() => result.current.booking.onType("instant"));
    expect(result.current.booking.types.find((t) => t.key === "instant")?.selected).toBe(true);
    expect(result.current.booking).not.toHaveProperty("unsaved");
  });
});

describe("bringing in reviews", () => {
  it("picks a place, asks for its link and says importing is not available", () => {
    const { result } = render();
    expect(result.current.reviews.canImport).toBe(false);
    act(() => result.current.reviews.onSelect("Google"));
    expect(result.current.reviews.urlPlaceholder).toBe("Paste your Google Maps or business link");
    act(() => result.current.reviews.onUrl("https://maps.app.goo.gl/x"));
    expect(result.current.reviews.canImport).toBe(true);
    act(() => result.current.reviews.onImport());
    expect(toast.info).toHaveBeenCalled();
    act(() => result.current.reviews.onSelect("Google"));
    expect(result.current.reviews.selected).toBe("");
  });
});

describe("the pricing editor", () => {
  const tickets = (r: { current: { pricing: { tickets: { key: string }[] } } }) => r.current.pricing.tickets;

  it("starts with one Adult ticket, which can't be removed while it is the only one", () => {
    const { result } = render();
    expect(result.current.pricing.tickets).toMatchObject([{ label: "Adult", unit: "per_person", amount: "" }]);
    act(() => result.current.pricing.onRemoveTicket(tickets(result)[0].key));
    expect(result.current.pricing.tickets).toHaveLength(1);
  });

  it("adds, edits and removes tickets and add-ons", () => {
    const { result } = render();
    act(() => result.current.pricing.onAddTicket());
    const second = tickets(result)[1].key;
    act(() => result.current.pricing.onTicket(second, { label: "Private group", amount: "50000", unit: "per_booking" }));
    expect(result.current.draft.pricing.tickets[1]).toMatchObject({ label: "Private group", amount: "50000", unit: "per_booking" });
    act(() => result.current.pricing.onAddAddon());
    const addon = result.current.pricing.addons[0].key;
    act(() => result.current.pricing.onAddon(addon, { label: "Lunch", amount: "3000" }));
    expect(result.current.draft.pricing.addons).toMatchObject([{ label: "Lunch", amount: "3000", unit: "per_booking" }]);
    act(() => result.current.pricing.onRemoveAddon(addon));
    act(() => result.current.pricing.onRemoveTicket(second));
    expect(result.current.draft.pricing.addons).toEqual([]);
    expect(result.current.draft.pricing.tickets).toHaveLength(1);
  });

  it("offers a group discount once a ticket is charged per person, and a day rate only for a repeating experience", () => {
    const { result } = render();
    expect(result.current.pricing.canGroupDiscount).toBe(false);
    expect(result.current.pricing.groupHint).toMatch(/charged per person/);
    expect(result.current.pricing.canDayRate).toBe(false);
    act(() => result.current.pricing.onTicket(tickets(result)[0].key, { amount: "10000" }));
    expect(result.current.pricing.canGroupDiscount).toBe(true);
    expect(result.current.pricing.groupHint).toBeNull();
    expect(result.current.pricing.canDayRate).toBe(false);
    expect(result.current.pricing.dayRateHint).toMatch(/repeat/);
    act(() => result.current.onField("whenType", "recurring"));
    expect(result.current.pricing.canDayRate).toBe(true);
  });

  it("adds a day rate on the first priced ticket, toggles its days, and drops it with its ticket", () => {
    const { result } = render();
    act(() => result.current.onField("whenType", "recurring"));
    act(() => result.current.pricing.onTicket(tickets(result)[0].key, { amount: "10000" }));
    act(() => result.current.pricing.onAddTicket());
    const second = tickets(result)[1].key;
    act(() => result.current.pricing.onTicket(second, { label: "Child", amount: "5000" }));
    act(() => result.current.pricing.onAddDiscount("day_of_week"));
    const rate = result.current.pricing.discounts[0];
    expect(rate).toMatchObject({ kind: "day_of_week", ticketKey: tickets(result)[0].key });
    act(() => result.current.pricing.onDiscount(rate.key, { ticketKey: second }));
    act(() => result.current.pricing.onToggleDay(rate.key, 6));
    act(() => result.current.pricing.onToggleDay(rate.key, 5));
    act(() => result.current.pricing.onToggleDay(rate.key, 6));
    expect(result.current.draft.pricing.discounts[0].days).toEqual([5]);
    act(() => result.current.pricing.onRemoveTicket(second));
    expect(result.current.draft.pricing.discounts).toEqual([]);
  });

  it("adds and removes a group discount", () => {
    const { result } = render();
    act(() => result.current.pricing.onAddDiscount("group"));
    const key = result.current.pricing.discounts[0].key;
    act(() => result.current.pricing.onDiscount(key, { minGuests: "4", percentOff: "10" }));
    expect(result.current.draft.pricing.discounts[0]).toMatchObject({ kind: "group", minGuests: "4", percentOff: "10" });
    act(() => result.current.pricing.onRemoveDiscount(key));
    expect(result.current.draft.pricing.discounts).toEqual([]);
  });
});

describe("moving through the sections", () => {
  it("starts on the basics with nothing done", () => {
    const { result } = render();
    expect(result.current.step).toBe(1);
    expect(result.current.doneCount).toBe(0);
    expect(result.current.steps).toHaveLength(11);
    expect(result.current.header).toMatchObject({ title: "Your new experience", chip: "Draft" });
  });

  it("goes forward, back and straight to a section, staying inside 1 to 11", () => {
    const { result } = render();
    act(() => fillEverything(result.current));
    act(() => result.current.onNext());
    expect(result.current.step).toBe(2);
    act(() => result.current.onBack());
    act(() => result.current.onBack());
    expect(result.current.step).toBe(1);
    act(() => result.current.onStep(10));
    expect(result.current.nextLabel).toBe("Review and publish");
    act(() => result.current.onStep(40));
    expect(result.current.step).toBe(11);
  });

  it("won't move past step 1 until the title and both descriptions are written", () => {
    const { result } = render();
    expect(result.current.canContinue).toBe(false);
    expect(result.current.stepBar.canNext).toBe(false);
    expect(result.current.steps[1].blocked).toBe(true);
    act(() => result.current.onNext());
    act(() => result.current.onStep(5));
    expect(result.current.step).toBe(1);

    act(() => {
      result.current.onField("title", "Lagoon kayak");
      result.current.onField("hook", "Paddle at sunrise.");
      result.current.onField("desc", words(99));
    });
    expect(result.current.canContinue).toBe(false);
    expect(result.current.derived.descError).toBe("Write at least 100 words. 1 to go.");

    act(() => result.current.onField("desc", LONG));
    expect(result.current.canContinue).toBe(true);
    expect(result.current.derived.descError).toBeNull();
    act(() => result.current.onNext());
    expect(result.current.step).toBe(2);
  });

  it("won't move past the category step until a category, a subcategory and a tag are picked", () => {
    const { result } = render();
    act(() => writeBasics(result.current));
    act(() => result.current.onNext());
    expect(result.current.step).toBe(2);
    expect(result.current.canContinue).toBe(false);

    act(() => result.current.onPickCategory("Art & creativity"));
    act(() => result.current.onToggle("tags", "Walking"));
    expect(result.current.canContinue).toBe(false);
    act(() => result.current.onToggle("subs", "Photography walk"));
    expect(result.current.canContinue).toBe(true);
    expect(result.current.steps[1].done).toBe(true);
  });

  it("offers the category tip only after two minutes on that step, and again on each new visit", () => {
    vi.useFakeTimers();
    try {
      const { result } = render();
      act(() => writeBasics(result.current));
      act(() => result.current.onNext());
      expect(result.current.categoryTip).toBe(false);
      act(() => vi.advanceTimersByTime(119_000));
      expect(result.current.categoryTip).toBe(false);
      act(() => vi.advanceTimersByTime(1_000));
      expect(result.current.categoryTip).toBe(true);

      act(() => result.current.onBack());
      expect(result.current.categoryTip).toBe(false);
      act(() => result.current.onNext());
      expect(result.current.categoryTip).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("takes a repeating schedule's start and end time, keeping the end when the start moves", () => {
    const { result } = render();
    act(() => result.current.derived.hours.onStart("16:00"));
    act(() => result.current.derived.hours.onEnd("19:00"));
    expect(result.current.draft).toMatchObject({ slots: ["16:00"], dur: "3" });
    expect(result.current.derived.hours).toMatchObject({ start: "16:00", end: "19:00" });

    act(() => result.current.derived.hours.onStart("17:00"));
    expect(result.current.draft).toMatchObject({ slots: ["17:00"], dur: "2" });
    expect(result.current.derived.hours.end).toBe("19:00");
  });

  it("offers every day as a repeating schedule, picking all seven days", () => {
    const { result } = render();
    expect(result.current.howOften.map((o) => o.label)).toEqual(["Every day", "Every week", "Every 2 weeks", "Once a month"]);
    expect(result.current.howOften.find((o) => o.key === "1")?.selected).toBe(true);

    act(() => result.current.howOften[0].onPick());
    expect(result.current.draft).toMatchObject({ every: 1, days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] });
    expect(result.current.howOften.filter((o) => o.selected).map((o) => o.label)).toEqual(["Every day"]);

    // Taking a day off makes it weekly again.
    act(() => result.current.onToggle("days", "Sun"));
    expect(result.current.howOften.filter((o) => o.selected).map((o) => o.label)).toEqual(["Every week"]);

    act(() => result.current.howOften[0].onPick());
    act(() => result.current.howOften[1].onPick());
    expect(result.current.draft.days).toEqual([]);
  });

  it("opens one date calendar at a time, closes it on a pick, and lets the end date be cleared", () => {
    const { result } = render();
    expect(result.current.derived.date).toMatchObject({ value: null, open: false, onClear: null });

    act(() => result.current.derived.date.onOpenChange(true));
    act(() => result.current.derived.until.onOpenChange(true));
    expect(result.current.derived.date.open).toBe(false);
    expect(result.current.derived.until.open).toBe(true);

    act(() => result.current.derived.until.onPick(new Date(2030, 5, 12)));
    expect(result.current.draft.until).toBe("2030-06-12");
    expect(result.current.derived.until).toMatchObject({ value: "Wednesday 12 June 2030", open: false });
    act(() => result.current.derived.until.onClear!());
    expect(result.current.draft.until).toBe("");

    act(() => result.current.derived.date.onPick(new Date(2030, 5, 14)));
    expect(result.current.draft.date).toBe("2030-06-14");
    expect(result.current.derived.date.onClear).toBeNull();
  });

  it("keeps the long description to 500 words and counts them", () => {
    const { result } = render();
    expect(result.current.derived.descCount).toBe("0 of 500 words");
    expect(result.current.derived.descError).toBeNull();
    act(() => result.current.onField("desc", words(700)));
    expect(result.current.derived.descWords).toBe(500);
    expect(result.current.derived.descCount).toBe("500 of 500 words");
  });

  it("keeps the short description to 500 characters and counts them", () => {
    const { result } = render();
    expect(result.current.derived.hookCount).toBe("0 of 500 characters");
    act(() => result.current.onField("hook", "abcdefghi ".repeat(80)));
    expect(result.current.draft.hook).toHaveLength(500);
    expect(result.current.derived.hookCount).toBe("500 of 500 characters");
  });

  it("shows the tip for the field last clicked into", () => {
    const { result } = render();
    expect(result.current.tip).toBeNull();
    act(() => result.current.onFocusField("hook"));
    expect(result.current.tip).toBe("hook");
    act(() => result.current.onFocusField("desc"));
    expect(result.current.tip).toBe("desc");
  });

  it("has no review button in the header; the step nav opens the review", () => {
    const { result } = render();
    expect(result.current.header.actions).toEqual([]);
  });

});

describe("filling it in", () => {
  it("keeps typed text in the draft and in the title of the header", () => {
    const { result } = render();
    act(() => result.current.onField("title", "Lagos Island Photowalk"));
    expect(result.current.draft.title).toBe("Lagos Island Photowalk");
    expect(result.current.header.title).toBe("Lagos Island Photowalk");
    expect(result.current.derived.titleCount).toBe(22);
  });

  it("picks more than one category, groups their subcategories, and drops a category's subcategories when it is unpicked", () => {
    const { result } = render();
    act(() => result.current.onPickCategory("Art & creativity"));
    act(() => result.current.onPickCategory("Wellness & calm"));
    expect(result.current.draft.cats).toEqual(["Art & creativity", "Wellness & calm"]);
    expect(result.current.options.subGroups.map((g) => g.category)).toEqual(["Art & creativity", "Wellness & calm"]);
    expect(result.current.options.subGroups[1].subs).toContain("Yoga");

    act(() => result.current.onToggle("subs", "Photography walk"));
    act(() => result.current.onToggle("subs", "Yoga"));
    expect(result.current.draft.subs).toEqual(["Photography walk", "Yoga"]);

    act(() => result.current.onPickCategory("Art & creativity"));
    expect(result.current.draft.cats).toEqual(["Wellness & calm"]);
    expect(result.current.draft.subs).toEqual(["Yoga"]);
  });

  it("toggles tags, days and food on and off", () => {
    const { result } = render();
    act(() => result.current.onToggle("tags", "Walking"));
    expect(result.current.draft.tags).toEqual(["Walking"]);
    act(() => result.current.onToggle("tags", "Walking"));
    expect(result.current.draft.tags).toEqual([]);
  });

  it("adds, edits and removes lines", () => {
    const { result } = render();
    act(() => result.current.onListSet("inc", 0, "Photos"));
    act(() => result.current.onListAdd("inc"));
    expect(result.current.draft.inc).toEqual(["Photos", ""]);
    act(() => result.current.onListDel("inc", 0));
    expect(result.current.draft.inc).toEqual([""]);
  });

  it("prices a seat and shows what the host keeps", () => {
    const { result } = render();
    act(() => result.current.pricing.onTicket(result.current.pricing.tickets[0].key, { amount: "9000" }));
    act(() => result.current.onField("maxG", "8"));
    expect(result.current.derived.price.net).toBe("₦61,200");
    expect(result.current.derived.commissionPercent).toBe(15);
  });
});

describe("photos", () => {
  // Uploads come back numbered in the order they arrive (see builderHandlers).
  const file = (name: string, type = "image/jpeg") => new File([name], name, { type });

  it("uploads only images, in the order picked, then reorders and deletes, the first always the main photo", async () => {
    const { result } = render();
    act(() => result.current.onAddPhotos([file("a.jpg"), file("b.jpg"), file("notes.pdf", "application/pdf")]));
    expect(result.current.uploading).toBe(2);
    await waitFor(() => expect(result.current.draft.photos).toEqual([`${CLOUDINARY}photo-1.jpg`, `${CLOUDINARY}photo-2.jpg`]));
    expect(result.current.uploading).toBe(0);
    expect(result.current.photos).toEqual([`${CLOUDINARY}photo-1.jpg`, `${CLOUDINARY}photo-2.jpg`]);

    act(() => result.current.onReorderPhoto(1, 0));
    expect(result.current.photos).toEqual([`${CLOUDINARY}photo-2.jpg`, `${CLOUDINARY}photo-1.jpg`]);
    expect(result.current.draft.cover).toBe(0);
    // Out of range does nothing.
    act(() => result.current.onReorderPhoto(0, -1));
    act(() => result.current.onReorderPhoto(1, 2));
    expect(result.current.photos[0]).toBe(`${CLOUDINARY}photo-2.jpg`);

    act(() => result.current.onDeletePhoto(0));
    expect(result.current.photos).toEqual([`${CLOUDINARY}photo-1.jpg`]);
  });

  it("shows an old draft's cover first, and keeps it first once the order changes", () => {
    const store = renderHook(() => useListingDraft());
    act(() => store.result.current.update((d) => ({ ...d, photos: ["a", "b", "c"], cover: 2 })));
    const { result } = render();
    expect(result.current.photos).toEqual(["c", "a", "b"]);
    act(() => result.current.onReorderPhoto(2, 1));
    expect(result.current.draft).toMatchObject({ photos: ["c", "b", "a"], cover: 0 });
  });

  it("uploads the meeting point photo", async () => {
    const { result } = render();
    act(() => result.current.onMeetPhoto(undefined));
    expect(result.current.draft.meetPhoto).toBe("");
    act(() => result.current.onMeetPhoto(file("gate.jpg")));
    await waitFor(() => expect(result.current.draft.meetPhoto).toBe(`${CLOUDINARY}photo-1.jpg`));
  });

  it.each(["pending", "rejected"] as const)("tells a %s guide photos come after approval, without trying to upload", (status) => {
    access.current = status;
    const { result } = render();
    act(() => result.current.onAddPhotos([file("a.jpg")]));

    expect(toast.info).toHaveBeenCalledWith("You can add photos once your guide application is approved. Everything else can be filled in now.");
    expect(result.current.uploading).toBe(0);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("says why a photo couldn't be uploaded when itin does, and keeps the rest", async () => {
    server.use(http.get(apiUrl("/guide/uploads/cloudinary-signature"), () => HttpResponse.json({ detail: "Uploads are not configured" }, { status: 503 })));
    const { result } = render();
    act(() => result.current.onAddPhotos([file("a.jpg")]));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Uploads are not configured"));
    expect(result.current.draft.photos).toEqual([]);
    expect(result.current.uploading).toBe(0);
  });
});

describe("the location search", () => {
  it("shows results only after a keystroke, and clears and closes the search after each pick", async () => {
    const { result } = render();
    act(() => result.current.place.onOpen());
    expect(result.current.place.open).toBe(false);

    act(() => result.current.place.onQuery("freedom"));
    await waitFor(() => expect(result.current.place.results.map((r) => r.name)).toEqual(["Freedom Park"]));
    expect(result.current.place.open).toBe(true);
    expect(result.current.place.results[0].picked).toBe(false);

    act(() => result.current.place.onToggle(result.current.place.results[0]));
    expect(result.current.place).toMatchObject({ query: "", open: false });
    // The pin follows from Google.
    await waitFor(() => expect(result.current.draft.locations).toEqual([{ name: "Freedom Park", lat: FREEDOM_PARK.lat, lng: FREEDOM_PARK.lng }]));

    // Searching again shows it as picked, and picking it again takes it off.
    act(() => result.current.place.onQuery("freedom"));
    await waitFor(() => expect(result.current.place.results[0]?.picked).toBe(true));
    act(() => result.current.place.onToggle(result.current.place.results[0]));
    expect(result.current.draft.locations).toEqual([]);
    expect(result.current.place).toMatchObject({ query: "", open: false });
  });

  it("numbers the locations with the main meeting point first, and can make another one the main one", () => {
    const { result } = render();
    act(() => result.current.onField("locations", [
      { name: "the old fig tree", lat: null, lng: null },
      { name: "Freedom Park", lat: 6.45, lng: 3.39 },
      { name: "Tinubu Square", lat: 6.46, lng: 3.38 },
    ]));
    expect(result.current.place.selected.map((l) => [l.number, l.name, l.main])).toEqual([
      [1, "Freedom Park", true],
      [2, "the old fig tree", false],
      [3, "Tinubu Square", false],
    ]);
    // Only another place on the map can be the main meeting point.
    expect(result.current.place.selected.map((l) => Boolean(l.onMakeMain))).toEqual([false, false, true]);

    act(() => result.current.place.selected[2].onMakeMain!());
    expect(result.current.place.selected.map((l) => [l.number, l.name, l.main])).toEqual([
      [1, "Tinubu Square", true],
      [2, "the old fig tree", false],
      [3, "Freedom Park", false],
    ]);

    act(() => result.current.place.selected[1].onRemove());
    expect(result.current.draft.locations.map((l) => l.name)).toEqual(["Tinubu Square", "Freedom Park"]);
  });

  it("stops adding places once a listing has as many as it can take", async () => {
    const { result } = render();
    const ten = Array.from({ length: 10 }, (_, i) => ({ name: `Stop ${i + 1}`, lat: 6 + i / 100, lng: 3 }));
    act(() => result.current.onField("locations", ten));
    expect(result.current.place).toMatchObject({ full: true, maxLocations: 10 });

    act(() => result.current.place.suggestions[0].onPick());
    act(() => result.current.place.onQuery("the old fig tree"));
    await waitFor(() => expect(result.current.place.noMatch).toBe(true));
    act(() => result.current.place.onUseTyped());
    expect(result.current.draft.locations).toHaveLength(10);
  });

  it("offers popular places to pick without searching, and moves a picked one into the locations", () => {
    const { result } = render();
    expect(result.current.place.suggestions.map((s) => s.name)).toContain("Lekki Phase 1");
    expect(result.current.place.selected).toEqual([]);

    act(() => result.current.place.suggestions.find((s) => s.name === "Lekki Phase 1")!.onPick());
    expect(result.current.place.selected.map((l) => [l.name, l.pinned])).toEqual([["Lekki Phase 1", true]]);
    expect(result.current.place.suggestions.map((s) => s.name)).not.toContain("Lekki Phase 1");
    // The first place picked says which city and area it's in.
    expect(result.current.draft).toMatchObject({ city: "Lagos", area: "Lekki Phase 1" });

    act(() => result.current.place.suggestions.find((s) => s.name === "Abeokuta")!.onPick());
    expect(result.current.draft).toMatchObject({ city: "Lagos", area: "Lekki Phase 1" });
    expect(result.current.place.selected.map((l) => l.name)).toEqual(["Lekki Phase 1", "Abeokuta"]);

    act(() => result.current.place.selected[0].onRemove());
    expect(result.current.place.selected.map((l) => l.name)).toEqual(["Abeokuta"]);
    expect(result.current.place.suggestions.map((s) => s.name)).toContain("Lekki Phase 1");
  });

  it("takes the city and area from the pin Google gives a search result, keeping them when it doesn't say", async () => {
    const pinFor = (city?: string, district?: string) =>
      server.use(
        http.get(apiUrl(`/geo/places/${FREEDOM_PARK.placeId}`), () =>
          HttpResponse.json({ place_id: FREEDOM_PARK.placeId, latitude: 9, longitude: 7, city: city ?? null, district: district ?? null }),
        ),
      );
    const pickFreedomPark = async () => {
      act(() => result.current.place.onQuery("freedom"));
      await waitFor(() => expect(result.current.place.results).toHaveLength(1));
      act(() => result.current.place.onToggle(result.current.place.results[0]));
    };
    const { result } = render();
    pinFor();
    await pickFreedomPark();
    await waitFor(() => expect(result.current.draft.locations).toHaveLength(1));
    expect(result.current.draft).toMatchObject({ city: "Lagos", area: "" });
    act(() => result.current.place.selected[0].onRemove());
    pinFor("Abuja", "Jabi");
    await pickFreedomPark();
    await waitFor(() => expect(result.current.draft.locations).toHaveLength(1));
    expect(result.current.draft).toMatchObject({ city: "Abuja", area: "Jabi" });
  });

  it("says so when a picked place can't be pinned, and adds nothing", async () => {
    server.use(http.get(apiUrl(`/geo/places/${FREEDOM_PARK.placeId}`), () => new HttpResponse(null, { status: 503 })));
    const { result } = render();
    act(() => result.current.place.onQuery("freedom"));
    await waitFor(() => expect(result.current.place.results).toHaveLength(1));
    act(() => result.current.place.onToggle(result.current.place.results[0]));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't put that place on the map. Pick it again."));
    expect(result.current.draft.locations).toEqual([]);
  });

  it("adds the host's own words when nothing matches, with no pin, and says none is on the map", async () => {
    const { result } = render();
    act(() => result.current.place.onQuery("the old fig tree"));
    await waitFor(() => expect(result.current.place.noMatch).toBe(true));
    act(() => result.current.place.onUseTyped());
    expect(result.current.draft.locations).toEqual([{ name: "the old fig tree", lat: null, lng: null }]);
    expect(result.current.place.selected.map((l) => [l.name, l.pinned])).toEqual([["the old fig tree", false]]);
    expect(result.current.place.needsPin).toBe(true);
    expect(result.current.place).toMatchObject({ query: "", open: false });
  });
});

/** Every section filled in, as a guide would. */
function fillEverything(r: ReturnType<typeof useHostListingBuilderViewModel>) {
  r.onField("title", "Lagoon kayak and breakfast"); r.onField("hook", "Paddle at sunrise"); r.onField("desc", LONG);
  r.onPickCategory("Nature & outdoors");
  r.onToggle("subs", "Hike or trail walk");
  ["a", "b", "c"].forEach((t) => r.onToggle("tags", t));
  r.onField("locations", [{ name: "Freedom Park", lat: 6.45, lng: 3.39 }]);
  r.onField("cue", "The blue gate"); r.onField("meetPhoto", `${CLOUDINARY}gate.jpg`);
  r.onField("whenType", "request");
  r.pricing.onTicket(r.pricing.tickets[0].key, { amount: "15000" }); r.onField("maxG", "8"); r.onField("refund", "non_refundable");
  r.onListSet("inc", 0, "Breakfast"); r.onListSet("exc", 0, "Transport");
  r.onField("fitness", "moderate"); r.onField("agePolicy", "all_ages"); r.onField("access", "not_suitable");
  r.onField("photos", ["1", "2", "3", "4", "5"].map((n) => `${CLOUDINARY}${n}.jpg`));
  r.onField("safetyAgreed", true);
  r.onField("photoRightsAgreed", true);
}

describe("review and publish", () => {
  it("publishes a finished experience to itin, then clears the draft and goes to Experiences", async () => {
    let sent: Record<string, unknown> | null = null;
    server.use(
      http.post(apiUrl("/experiences/"), async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Lagoon kayak and breakfast" }, { status: 201 });
      }),
    );
    const { result } = render();
    act(() => result.current.onPublish());
    expect(sent).toBeNull();

    act(() => fillEverything(result.current));
    expect(result.current.canPublish).toBe(true);
    act(() => result.current.onPublish());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Your experience is live"));
    expect(sent).toMatchObject({
      title: "Lagoon kayak and breakfast",
      status: "ACTIVE",
      latitude: 6.45,
      fitness_level: "moderate",
      prices: [{ label: "Adult", amount: 15000, pricing_unit: "per_person", guest_type: "adult" }],
    });
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings");
    expect(result.current.draft.title).toBe("");
  });

  it("passes on what itin says is missing", async () => {
    server.use(
      http.post(apiUrl("/experiences/"), () =>
        HttpResponse.json({ detail: { message: "Add the missing details before publishing", missing: ["pin"] } }, { status: 422 }),
      ),
    );
    const { result } = render();
    act(() => fillEverything(result.current));
    act(() => result.current.onPublish());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Add the missing details before publishing"));
    expect(nav.push).not.toHaveBeenCalled();
    expect(result.current.draft.title).toBe("Lagoon kayak and breakfast");
  });

  it("won't publish for a guide who isn't approved yet, and says why", () => {
    access.current = "pending";
    const { result } = render();
    act(() => fillEverything(result.current));
    expect(result.current.canPublish).toBe(false);
    expect(result.current.publishBlock).toBe("You can publish once your guide application is approved.");
  });
});

describe("editing an experience", () => {
  const KAYAK = {
    id: "e1",
    status: "INACTIVE",
    review_note: "Use a photo from the trip.",
    title: "Lagoon kayak",
    headline: "Paddle at sunrise",
    city: "Lagos",
    schedule_type: "recurring",
    recurrence_days: ["sat"],
    start_times: ["07:30:00"],
    images: [`${CLOUDINARY}k.jpg`],
    fitness_level: "moderate",
  };

  it("loads the experience into the builder, then saves it and its price", async () => {
    nav.id = "e1";
    let put: Record<string, unknown> | null = null;
    let patched: unknown = null;
    server.use(
      http.get(apiUrl("/guide/experiences/e1"), () => HttpResponse.json(KAYAK)),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json({ prices: [{ id: "p1", label: "Adult", amount: "12000.00", pricing_unit: "per_person", guest_type: "adult" }] })),
      http.put(apiUrl("/experiences/e1"), async ({ request }) => {
        put = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...KAYAK, status: "ACTIVE" });
      }),
      http.patch(apiUrl("/experiences/e1/prices/p1"), async ({ request }) => {
        patched = await request.json();
        return HttpResponse.json({});
      }),
    );
    const { result } = render();
    expect(result.current.loadingListing).toBe(true);

    await waitFor(() => expect(result.current.draft.title).toBe("Lagoon kayak"));
    expect(result.current.loadingListing).toBe(false);
    expect(result.current.editing).toBe(true);
    expect(result.current.header).toMatchObject({ chip: "Editing" });
    expect(result.current.draft).toMatchObject({ days: ["Sat"], slots: ["07:30"], fitness: "moderate" });
    expect(result.current.draft.pricing.tickets).toMatchObject([{ id: "p1", amount: "12000" }]);

    act(() => fillEverything(result.current));
    act(() => result.current.onPublish());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Your changes are live"));
    expect(put).toMatchObject({ title: "Lagoon kayak and breakfast", status: "ACTIVE" });
    expect(patched).toEqual({ label: "Adult", amount: 15000, pricing_unit: "per_person", guest_type: "adult" });
  });

  it("keeps an unsaved new experience, and unsent changes, when another one is opened", async () => {
    server.use(
      http.get(apiUrl("/guide/experiences/e1"), () => HttpResponse.json(KAYAK)),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json({ prices: [] })),
    );
    const writing = render();
    act(() => writing.result.current.onField("title", "Half written walk"));
    writing.unmount();

    nav.id = "e1";
    const editing = render();
    await waitFor(() => expect(editing.result.current.draft.title).toBe("Lagoon kayak"));
    act(() => editing.result.current.onField("title", "Lagoon kayak at dawn"));
    editing.unmount();

    nav.id = null;
    const fresh = render();
    expect(fresh.result.current.draft.title).toBe("Half written walk");
    fresh.unmount();

    nav.id = "e1";
    expect(render().result.current.draft.title).toBe("Lagoon kayak at dawn");
  });

  it("starts a new experience fresh after an unfinished edit", async () => {
    nav.id = "e1";
    server.use(
      http.get(apiUrl("/guide/experiences/e1"), () => HttpResponse.json(KAYAK)),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json({ prices: [] })),
    );
    const editing = render();
    await waitFor(() => expect(editing.result.current.editing).toBe(true));
    editing.unmount();

    nav.id = null;
    const { result } = render();
    await waitFor(() => expect(result.current.editing).toBe(false));
    expect(result.current.draft.title).toBe("");
  });
});

describe("saving for later", () => {
  const LIVE = { id: "e2", status: "ACTIVE", title: "Lekki market walk", city: "Lagos" };
  const QUIET = { id: "e3", status: "INACTIVE", title: "Badagry heritage day", city: "Lagos" };
  const editHandlers = (listing: { id: string }) => [
    http.get(apiUrl(`/guide/experiences/${listing.id}`), () => HttpResponse.json(listing)),
    http.get(apiUrl(`/experiences/${listing.id}/pricing`), () => HttpResponse.json({ prices: [] })),
  ];

  it("keeps a new experience in itin, not live, with no half-set schedule or tickets", async () => {
    let sent: Record<string, unknown> | null = null;
    server.use(
      http.post(apiUrl("/experiences/"), async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "e9", status: "INACTIVE", title: "Lagoon kayak" }, { status: 201 });
      }),
    );
    const { result } = render();
    act(() => writeBasics(result.current));
    act(() => result.current.onField("whenType", "once"));
    act(() => result.current.onSaveLater());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved. Pick it up again from Experiences."));
    expect(sent).toMatchObject({ title: "Lagoon kayak", status: "INACTIVE", schedule_type: null, event_start_date: null, prices: [] });
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings");
    expect(result.current.draft.title).toBe("");
  });

  it("asks for a title first and sends nothing", () => {
    let posted = false;
    server.use(http.post(apiUrl("/experiences/"), () => ((posted = true), HttpResponse.json({}, { status: 201 }))));
    const { result } = render();
    act(() => result.current.onSaveLater());
    expect(toast.error).toHaveBeenCalledWith("Give your experience a title first, so you can find it on Experiences.");
    expect(result.current.step).toBe(1);
    expect(nav.push).not.toHaveBeenCalled();
    expect(posted).toBe(false);
  });

  it("keeps the draft and stays when itin refuses it", async () => {
    server.use(http.post(apiUrl("/experiences/"), () => HttpResponse.json({ detail: "Something went wrong" }, { status: 500 })));
    const { result } = render();
    act(() => writeBasics(result.current));
    act(() => result.current.onSaveLater());
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(nav.push).not.toHaveBeenCalled();
    expect(result.current.draft.title).toBe("Lagoon kayak");
  });

  it("keeps a guide who isn't approved yet on this computer", () => {
    access.current = "pending";
    const { result } = render();
    act(() => writeBasics(result.current));
    act(() => result.current.onSaveLater());
    expect(toast.success).toHaveBeenCalledWith("Saved on this computer. You can publish once your guide application is approved.");
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings");
    expect(result.current.draft.title).toBe("Lagoon kayak");
  });

  it("saves changes to an experience that isn't live, and leaves it off", async () => {
    nav.id = QUIET.id;
    let put: Record<string, unknown> | null = null;
    server.use(
      ...editHandlers(QUIET),
      http.put(apiUrl(`/experiences/${QUIET.id}`), async ({ request }) => {
        put = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(QUIET);
      }),
    );
    const { result } = render();
    await waitFor(() => expect(result.current.draft.editingStatus).toBe("INACTIVE"));
    act(() => result.current.onField("hook", "A day on the old slave route."));
    act(() => result.current.onSaveLater());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved. Pick it up again from Experiences."));
    expect(put).toMatchObject({ title: "Badagry heritage day", headline: "A day on the old slave route.", status: "INACTIVE" });
  });

  it("saves changes to a listing itin keeps as a draft, and leaves it a draft", async () => {
    const DRAFTED = { ...QUIET, id: "e4", status: "DRAFT", title: "Ikoyi supper club" };
    nav.id = DRAFTED.id;
    let put: Record<string, unknown> | null = null;
    server.use(
      ...editHandlers(DRAFTED),
      http.put(apiUrl(`/experiences/${DRAFTED.id}`), async ({ request }) => {
        put = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(DRAFTED);
      }),
    );
    const { result } = render();
    await waitFor(() => expect(result.current.draft.editingStatus).toBe("DRAFT"));
    act(() => result.current.onSaveLater());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved. Pick it up again from Experiences."));
    expect(put).toMatchObject({ title: "Ikoyi supper club", status: "DRAFT" });
  });

  it("never takes a live experience off: its changes stay on this computer", async () => {
    nav.id = LIVE.id;
    let put = false;
    server.use(...editHandlers(LIVE), http.put(apiUrl(`/experiences/${LIVE.id}`), () => ((put = true), HttpResponse.json(LIVE))));
    const { result } = render();
    await waitFor(() => expect(result.current.draft.editingStatus).toBe("ACTIVE"));
    act(() => result.current.onSaveLater());
    expect(toast.success).toHaveBeenCalledWith("Your changes are kept on this computer. They go live when you publish them.");
    expect(put).toBe(false);
    expect(result.current.draft.title).toBe("Lekki market walk");
  });
});

describe("starting from a template", () => {
  it("fills in a draft and drops the template from the address", () => {
    nav.template = "portrait-walk";
    const { result } = render();

    expect(result.current.draft.title).toBe("Golden hour portrait walk");
    expect(result.current.draft.pricing.tickets).toMatchObject([{ label: "Adult", amount: "10000" }]);
    expect(nav.replace).toHaveBeenCalledWith("/host/dashboard/listings/new");
    expect(toast).not.toHaveBeenCalled();
  });

  it("ignores a template it doesn't know", () => {
    nav.template = "nope";
    const { result } = render();
    expect(result.current.draft.title).toBe("");
  });

  it("asks for nothing to be ticked, but still needs each required step filled in before the next", () => {
    nav.template = "portrait-walk";
    const { result } = render();
    expect(result.current).not.toHaveProperty("check");

    // The template's description is a start; it still needs the host's own 100 words.
    expect(result.current.canContinue).toBe(false);
    act(() => result.current.onField("desc", LONG));
    expect(result.current.canContinue).toBe(true);
    act(() => result.current.onNext());
    expect(result.current.step).toBe(2);
    // Categories come from the template, but the location doesn't: step 3 is as far as it goes.
    act(() => result.current.onStep(9));
    expect(result.current.step).toBe(3);
    expect(result.current.canContinue).toBe(false);
  });

  it("won't skip past any required step that isn't filled in", () => {
    const { result } = render();
    act(() => writeRequired(result.current));
    act(() => result.current.onStep(9));
    expect(result.current.step).toBe(3);
    expect(result.current.steps[3].blocked).toBe(true);
    act(() => result.current.onField("locations", [{ name: "Freedom Park", lat: 6.45, lng: 3.39 }]));
    act(() => result.current.onField("cue", "The blue gate"));
    act(() => result.current.onField("meetPhoto", "x.jpg"));
    act(() => result.current.onNext());
    expect(result.current.step).toBe(4);
  });

  it("offers to bring back a draft the template replaced", () => {
    const store = renderHook(() => useListingDraft());
    act(() => store.result.current.update((d) => ({ ...d, title: "My own walk" })));
    nav.template = "boat-morning";
    const { result } = render();

    expect(result.current.draft.title).toBe("Boat morning");
    expect(toast).toHaveBeenCalledWith(expect.stringContaining("replaced the draft you had"), expect.anything());
    const { action } = toast.mock.calls[0][1] as { action: { onClick: () => void } };
    act(() => action.onClick());
    expect(result.current.draft.title).toBe("My own walk");
  });
});

describe("the Filled preview", () => {
  beforeEach(() => {
    window.localStorage.setItem("myjourny:host-preview", "full");
    const sampleStore = renderHook(() => useSampleDraft());
    act(() => sampleStore.result.current.clear());
  });

  it("shows the sample experience, every section done, with both descriptions filled", () => {
    const { result } = render();
    expect(result.current.draft.title).toBe("Lagos Island photowalk at golden hour");
    expect(result.current.derived.descWords).toBeGreaterThanOrEqual(100);
    expect(result.current.doneCount).toBe(8);
    expect(result.current.canContinue).toBe(true);
  });

  it("keeps edits to the sample in memory, away from the host's own draft", () => {
    const { result } = render();
    act(() => result.current.onField("title", "Changed in the preview"));
    expect(result.current.draft.title).toBe("Changed in the preview");
    expect(window.localStorage.getItem("myjourny:host-listing-draft")).toBeNull();
  });

  it("publishes nothing from the sample", () => {
    const { result } = render();
    act(() => result.current.onStep(11));
    act(() => result.current.onPublish());
    expect(toast.info).toHaveBeenCalledWith("This is the sample experience, so nothing was published.");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("shows the host's own draft again once switched back to Empty", () => {
    const { result } = render();
    act(() => {
      window.localStorage.removeItem("myjourny:host-preview");
      window.dispatchEvent(new StorageEvent("storage"));
    });
    expect(result.current.draft.title).toBe("");
  });
});

describe("the country picker", () => {
  it("lists the countries we support, and keeps a listing's own country when it isn't one of them", () => {
    const { result } = render();
    expect(result.current.place.country).toBe("Nigeria");
    expect(result.current.place.countries).toContain("Ghana");
    expect(result.current.place.countries).not.toContain("Uganda");
    act(() => result.current.place.onCountry("Uganda"));
    expect(result.current.place.country).toBe("Uganda");
    expect(result.current.place.countries).toContain("Uganda");
  });
});
