import { act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderHookWithProviders } from "@/test/utils/render";

import { useHostListingDetailViewModel } from "./use-host-listing-detail-view-model";

const nav = vi.hoisted(() => ({ push: vi.fn(), preview: "full" as string | null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.preview ? `preview=${nav.preview}` : ""),
}));
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const change = vi.hoisted(() => ({ mutate: vi.fn() }));
const copy = vi.hoisted(() => ({ mutate: vi.fn() }));
const remove = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("../model/guide-listings-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../model/guide-listings-api")>()),
  useGuideListingAction: () => change,
  useDuplicateGuideExperience: () => copy,
  useDeleteGuideExperience: () => remove,
}));
// The design's samples for ?preview=full; `real` stands in for itin.
const data = vi.hoisted(() => ({ real: null as null | { loading: boolean; found: boolean; detail?: object } }));
vi.mock("../model/listing-detail-data", async () => {
  const { SAMPLE_LISTINGS } = await import("../model/sample-listings");
  const { SAMPLE_LISTING_DETAILS } = await import("../model/sample-listing-details");
  return {
    useHostListingDetail: (id: string, preview: string | null) => {
      if (data.real) {
        const found = data.real.found ? SAMPLE_LISTINGS[0] : null;
        const detail = found ? { ...SAMPLE_LISTING_DETAILS.l1, ...data.real.detail } : null;
        return { listing: found, detail, loading: data.real.loading };
      }
      return preview === "full"
        ? { listing: SAMPLE_LISTINGS.find((l) => l.id === id) ?? null, detail: SAMPLE_LISTING_DETAILS[id] ?? null, loading: false }
        : { listing: null, detail: null, loading: false };
    },
  };
});

beforeEach(() => {
  window.localStorage.clear();
  nav.preview = "full";
  data.real = null;
  nav.push.mockReset();
  Object.values(toast).forEach((t) => t.mockReset());
  [change, copy, remove].forEach((m) => m.mutate.mockReset());
});

const render = (id: string) => renderHookWithProviders(() => useHostListingDetailViewModel(id)).result;

describe("a live experience", () => {
  it("has the header, no banner, four stats and the coming-up dates", () => {
    const { current } = render("l1");
    expect(current.header).toMatchObject({ title: "Lagos Island Photowalk", chip: "Live" });
    expect(current.header.actions[0]).toMatchObject({ label: "Edit experience", href: "/host/dashboard/listings/new" });
    expect(current.banner).toBeNull();
    expect(current.stats).toHaveLength(4);
    expect(current.dates.map((d) => d.seats)).toEqual(["6 of 8 booked", "3 of 8 booked", "1 of 8 booked", "No bookings yet, 8 places free", "All 8 places taken"]);
    expect(current.next).toMatchObject({ title: "Sat 20 Sept", meta: "Tomorrow, 16:00 · 6 of 8 booked" });
    expect(current.pay.net).toBe("₦68,000");
    expect(current.meetCue).toBe("The yellow gate beside Freedom Park");
  });

  it("switches between About, Reviews and Rules and settings", () => {
    const result = render("l1");
    expect(result.current.tab).toBe("About");
    act(() => result.current.tabs[1].onSelect());
    expect(result.current.tab).toBe("Reviews");
    expect(result.current.reviews.reviews.map((r) => r.author)).toEqual(["Ifeoma A.", "Kemi S."]);
    // On the listing's own page, each review doesn't name the listing again.
    expect(result.current.reviews.reviews[0]).toMatchObject({ rating: 5, listing: null });
    act(() => result.current.tabs[2].onSelect());
    expect(result.current.rules).toHaveLength(7);
    expect(result.current.rules[0].label).toBe("How people book");
  });

  it("sends actions where they belong", () => {
    const result = render("l1");
    const click = (label: string) => act(() => result.current.actions.find((a) => a.label === label)!.onClick());
    click("Edit this experience");
    expect(nav.push).toHaveBeenLastCalledWith("/host/dashboard/listings/new");
    click("Block a date");
    expect(nav.push).toHaveBeenLastCalledWith("/host/dashboard/calendar");
    act(() => result.current.next!.onGuests());
    expect(nav.push).toHaveBeenLastCalledWith("/host/dashboard/bookings");
    click("Pause new bookings");
    expect(toast.info).toHaveBeenCalled();
  });

  it("copies the guest link", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } });
    const result = render("l1");
    await act(async () => result.current.actions.find((a) => a.label === "Copy the guest link")!.onClick());
    expect(toast.success).toHaveBeenCalledWith("Link copied");
  });

  it("says so when the link can't be copied", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("no")) } });
    const result = render("l1");
    await act(async () => result.current.actions.find((a) => a.label === "Copy the guest link")!.onClick());
    expect(toast.error).toHaveBeenCalled();
  });
});

describe("the other statuses", () => {
  it.each([
    ["l2", "amber", "In review", "Edit experience"],
    ["l3", "grey", "Archived", "Duplicate this experience"],
    ["l5", "blue", "Sold out on Sun 21 Sept", "See guests"],
    ["l6", "grey", "Hidden from search", "Show in search"],
    ["l7", "amber", "Paused until 1 October", "Resume now"],
    ["l8", "red", "Not approved yet", "Fix and resubmit"],
  ])("%s shows its banner", (id, tone, title, button) => {
    expect(render(id).current.banner).toMatchObject({ tone, title, button });
  });

  it("an in-review experience has no dates, no reviews and no next date", () => {
    const { current } = render("l2");
    expect(current.dates).toEqual([]);
    expect(current.next).toBeNull();
    expect(current.detail?.noDates).toMatch(/once the experience is approved/);
  });

  it("an archived experience has no Edit experience in the header", () => {
    expect(render("l3").current.header.actions).toEqual([]);
  });

  it("the banner button runs its action", () => {
    const rejected = render("l8");
    act(() => rejected.current.banner!.onButton());
    expect(nav.push).toHaveBeenLastCalledWith("/host/dashboard/listings/new");

    const soldOut = render("l5");
    act(() => soldOut.current.banner!.onButton());
    expect(nav.push).toHaveBeenLastCalledWith("/host/dashboard/bookings");

    const paused = render("l7");
    act(() => paused.current.banner!.onButton());
    expect(toast.info).toHaveBeenCalled();
  });
});

describe("an experience that isn't there", () => {
  it("is not found for an unknown id and for a host with nothing", () => {
    expect(render("zzz").current.notFound).toBe(true);
    nav.preview = null;
    window.localStorage.clear();
    expect(render("l1").current.notFound).toBe(true);
  });

  it("edits and fixes a real experience in the builder", () => {
    nav.preview = null;
    data.real = { loading: false, found: true };
    const result = render("e1");
    expect(result.current.header.actions[0]).toMatchObject({ href: "/host/dashboard/listings/new?id=e1" });
    act(() => result.current.actions[0].onClick());
    expect(nav.push).toHaveBeenLastCalledWith("/host/dashboard/listings/new?id=e1");
  });

  it("isn't 'not found' while the experience is still loading", () => {
    nav.preview = null;
    data.real = { loading: true, found: false };
    expect(render("e1").current).toMatchObject({ loading: true, notFound: false });

    data.real = { loading: false, found: false };
    expect(render("e1").current).toMatchObject({ loading: false, notFound: true });

    data.real = { loading: false, found: true };
    expect(render("e1").current.notFound).toBe(false);
  });
});

describe("preview as a guest", () => {
  it("isn't offered any more", () => {
    const result = render("l1");
    expect(result.current.actions.map((a) => a.label)).not.toContain("Preview as a guest");
  });
});

describe("actions on a real experience", () => {
  beforeEach(() => {
    nav.preview = null;
    data.real = {
      loading: false,
      found: true,
      detail: {
        actions: [
          { label: "Pause new bookings", action: "pause" },
          { label: "Duplicate", action: "duplicate" },
          { label: "Delete", action: "delete" },
        ],
      },
    };
  });
  const click = (result: ReturnType<typeof render>, label: string) =>
    act(() => result.current.actions.find((a) => a.label === label)!.onClick());

  it("pauses it in itin and says so", () => {
    const result = render("l1");
    click(result, "Pause new bookings");

    expect(change.mutate).toHaveBeenCalledWith({ id: "l1", action: "pause" }, expect.any(Object));
    change.mutate.mock.calls[0][1].onSuccess();
    expect(toast.success).toHaveBeenCalledWith("New bookings for Lagos Island Photowalk are paused");
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("offers to fix what's missing when it can't go live again", () => {
    const result = render("l1");
    click(result, "Pause new bookings");
    change.mutate.mock.calls[0][1].onError({ response: { status: 422, data: { detail: { missing: ["photo"] } } } });

    expect(toast.error).toHaveBeenCalledWith("Add a photo before it goes live", expect.any(Object));
    toast.error.mock.calls[0][1].action.onClick();
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/new?id=l1");
  });

  it("duplicates it and opens the copy", () => {
    const result = render("l1");
    click(result, "Duplicate");
    copy.mutate.mock.calls[0][1].onSuccess({ id: "copy-1" });
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/new?id=copy-1");
  });

  it("asks before deleting, then deletes and goes back to the list", () => {
    const result = render("l1");
    click(result, "Delete");
    expect(remove.mutate).not.toHaveBeenCalled();

    toast.warning.mock.calls[0][1].action.onClick();
    expect(remove.mutate).toHaveBeenCalledWith("l1", expect.any(Object));
    remove.mutate.mock.calls[0][1].onSuccess();
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings");
  });
});
