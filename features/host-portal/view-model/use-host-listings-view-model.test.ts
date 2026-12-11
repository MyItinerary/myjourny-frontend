import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SAMPLE_LISTINGS } from "../model/sample-listings";
import { bulkMessage, doneMessage, useHostListingsViewModel } from "./use-host-listings-view-model";

const nav = vi.hoisted(() => ({ push: vi.fn(), preview: "full" as string | null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.preview ? `preview=${nav.preview}` : ""),
}));
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const data = vi.hoisted(() => ({ loading: false, real: null as unknown[] | null }));
vi.mock("../model/listings-data", () => ({
  isSample: (preview: string | null) => preview === "full",
  useHostListings: (preview: string | null) => ({
    listings: data.real ?? (preview === "full" ? SAMPLE_LISTINGS : []),
    loading: data.loading,
  }),
}));
const remove = vi.hoisted(() => ({ mutate: vi.fn() }));
const change = vi.hoisted(() => ({ mutate: vi.fn() }));
const bulk = vi.hoisted(() => ({ mutate: vi.fn() }));
const copy = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("../model/guide-listings-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../model/guide-listings-api")>()),
  useDeleteGuideExperience: () => remove,
  useGuideListingAction: () => change,
  useGuideBulkListingAction: () => bulk,
  useDuplicateGuideExperience: () => copy,
}));

beforeEach(() => {
  nav.preview = "full";
  data.loading = false;
  data.real = null;
  [remove, change, bulk, copy].forEach((m) => m.mutate.mockReset());
  nav.push.mockReset();
  Object.values(toast).forEach((fn) => fn.mockReset());
});

const render = () => renderHook(() => useHostListingsViewModel()).result;
const titles = (result: { current: ReturnType<typeof useHostListingsViewModel> }) => result.current.rows.map((r) => r.listing.title);

describe("page header and empty host", () => {
  it("summarises the experiences and offers a new one", () => {
    const { current } = render();
    expect(current.header.title).toBe("Your experiences");
    expect(current.header.subtitle).toBe("8 experiences · 1 live · 1 in review");
    expect(current.header.actions[0]).toMatchObject({ label: "Start a new experience", href: "/host/dashboard/listings/new" });
    expect(current.isEmpty).toBe(false);
  });

  it("is empty with no experiences", () => {
    nav.preview = null;
    const { current } = render();
    expect(current.isEmpty).toBe(true);
    expect(current.header.subtitle).toBe("Nothing here yet");
    expect(current.rows).toEqual([]);
    expect(current.noMatches).toBe(false);
  });
});

describe("search and filters", () => {
  it("searches by title and reports the count", () => {
    const result = render();
    expect(result.current.resultLine).toBe("All 8 experiences");

    act(() => result.current.onQuery("portrait"));

    expect(titles(result)).toEqual(expect.arrayContaining(["Harmattan Portrait Session", "Freedom Park Portraits"]));
    expect(result.current.rows).toHaveLength(2);
    expect(result.current.resultLine).toBe("2 experiences");
    expect(result.current.hasFilters).toBe(true);
  });

  it("filters by status, rating and category with a nested subcategory, and describes each", () => {
    const result = render();
    const group = (key: string) => result.current.groups.find((g) => g.key === key)!;
    expect(group("status").current).toBe("Any");

    act(() => result.current.onPick("status", "Live"));
    expect(titles(result)).toEqual(["Lagos Island Photowalk"]);
    expect(group("status")).toMatchObject({ current: "Live", active: true });
    expect(group("status").options.find((o) => o.value === "Live")!.selected).toBe(true);

    act(() => result.current.onClearFilters());
    act(() => result.current.onPick("rating", "Not rated yet"));
    expect(result.current.rows).toHaveLength(3);

    act(() => result.current.onClearFilters());
    act(() => result.current.onPick("category", "Art & creativity"));
    expect(group("category").current).toBe("Art & creativity");
    expect(group("category").options.find((o) => o.value === "Art & creativity")!.selected).toBe(true);

    act(() => result.current.onPick("category", "Water activity", "Boat cruise"));
    expect(titles(result)).toEqual(["Film Only Boat Morning"]);
    expect(group("category").current).toBe("Boat cruise");
    const water = group("category").options.find((o) => o.value === "Water activity")!;
    expect(water.selected).toBe(false);
    expect(water.subs.find((s) => s.value === "Boat cruise")!.selected).toBe(true);
  });

  it("shows the no-matches state and recovers with Show everything", () => {
    const result = render();
    act(() => result.current.onPick("status", "Live"));
    act(() => result.current.onPick("category", "Street life"));

    expect(result.current.rows).toEqual([]);
    expect(result.current.noMatches).toBe(true);
    expect(result.current.resultLine).toBe("0 experiences");

    act(() => result.current.onShowEverything());
    expect(result.current.rows).toHaveLength(8);
    expect(result.current.noMatches).toBe(false);
    expect(result.current.hasFilters).toBe(false);
  });
});

describe("sorting", () => {
  it("starts with no column sorted, then sorts by one, flips direction on the same column, and restarts on a new one", () => {
    const result = render();
    expect(result.current.columns.every((c) => c.direction === null)).toBe(true);

    act(() => result.current.onSort("next"));
    expect(result.current.columns.find((c) => c.key === "next")!.direction).toBe("asc");
    act(() => result.current.onSort("next"));
    expect(result.current.columns.find((c) => c.key === "next")!.direction).toBe("desc");

    act(() => result.current.onSort("price"));
    expect(result.current.columns.find((c) => c.key === "price")!.direction).toBe("asc");
    expect(result.current.columns.find((c) => c.key === "next")!.direction).toBeNull();
    expect(result.current.rows.map((r) => r.price)[0]).toBe("₦7,500");

    act(() => result.current.onSort("price"));
    expect(result.current.rows[0].price).toBe("₦18,000");
  });
});

describe("selection and bulk actions", () => {
  it("selects rows and all rows, and clears", () => {
    const result = render();
    expect(result.current.selection.count).toBe(0);

    act(() => result.current.selection.onToggleRow("l1"));
    act(() => result.current.selection.onToggleRow("l2"));
    expect(result.current.selection.label).toBe("2 experiences selected");
    expect(result.current.rows.filter((r) => r.selected)).toHaveLength(2);

    act(() => result.current.selection.onToggleRow("l2"));
    expect(result.current.selection.label).toBe("1 experience selected");

    act(() => result.current.selection.onToggleAll());
    expect(result.current.selection.allSelected).toBe(true);
    expect(result.current.selection.count).toBe(8);
    act(() => result.current.selection.onToggleAll());
    expect(result.current.selection.count).toBe(0);

    act(() => result.current.selection.onToggleRow("l1"));
    act(() => result.current.selection.onClear());
    expect(result.current.selection.count).toBe(0);
  });

  it("starts a fresh selection when the filters change", () => {
    const result = render();
    act(() => result.current.selection.onToggleRow("l1"));
    act(() => result.current.onPick("status", "Draft"));
    expect(result.current.selection.count).toBe(0);
  });

  it("only counts selected rows that are still shown", () => {
    const result = render();
    act(() => result.current.selection.onToggleAll());
    act(() => result.current.onQuery("kayak"));
    expect(result.current.selection.count).toBe(0);
  });

  it("clears the selection after a bulk action and says it isn't connected yet", () => {
    const result = render();
    act(() => result.current.selection.onToggleRow("l1"));

    act(() => result.current.selection.onBulk("archive"));

    expect(toast.info).toHaveBeenCalled();
    expect(result.current.selection.count).toBe(0);
  });
});

describe("row actions", () => {
  const listing = SAMPLE_LISTINGS[0];

  it("opens the details for See details, and the builder for a draft", () => {
    const result = render();
    act(() => result.current.onRowAction(listing, "details"));
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/l1");
    act(() => result.current.onRowAction(SAMPLE_LISTINGS[3], "details"));
    expect(nav.push).toHaveBeenLastCalledWith(`/host/dashboard/listings/new?id=${SAMPLE_LISTINGS[3].id}`);
  });

  it("opens the builder for Edit", () => {
    const result = render();
    act(() => result.current.onRowAction(listing, "edit"));
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/new");
  });

  it("copies the guest link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const result = render();

    await act(async () => result.current.onRowAction(listing, "copy-link"));

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/experiences/l1`);
    expect(toast.success).toHaveBeenCalledWith("Link copied");
  });

  it("says so when the link can't be copied", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("no")) } });
    const result = render();
    await act(async () => result.current.onRowAction(listing, "copy-link"));
    expect(toast.error).toHaveBeenCalled();
  });

  it("says the rest aren't connected yet", () => {
    const result = render();
    for (const action of ["duplicate", "hide", "show", "pause", "archive"] as const) {
      act(() => result.current.onRowAction(listing, action));
    }
    expect(toast.info).toHaveBeenCalledTimes(5);
  });

  it("blocks deleting an experience that still has bookings to come", () => {
    const result = render();
    act(() => result.current.onRowAction(listing, "delete"));
    expect(result.current.dialog).toEqual({ kind: "blocked", id: "l1", title: "Lagos Island Photowalk", upcoming: 4 });

    act(() => result.current.onCloseDialog());
    expect(result.current.dialog).toBeNull();
  });

  it("warns about what deleting loses when nothing is coming up", () => {
    const result = render();
    act(() => result.current.onRowAction(SAMPLE_LISTINGS[2], "delete"));
    expect(result.current.dialog).toEqual({ kind: "ok", id: "l3", title: "Harmattan Portrait Session", rating: "4.9" });

    act(() => result.current.onRowAction(SAMPLE_LISTINGS[3], "delete"));
    expect(result.current.dialog).toMatchObject({ kind: "ok", rating: null });

    act(() => result.current.onDialogDelete());
    expect(toast.info).toHaveBeenCalled();
    expect(remove.mutate).not.toHaveBeenCalled();
    expect(result.current.dialog).toBeNull();
  });
});

describe("a guide's real experiences", () => {
  const kayak = { ...SAMPLE_LISTINGS[3], id: "e1", title: "Lagoon kayak", rating: "-", future: 0 };

  beforeEach(() => {
    nav.preview = null;
    data.real = [kayak];
  });

  it("says nothing about emptiness while they load", () => {
    data.real = [];
    data.loading = true;
    const { current } = render();
    expect(current.loading).toBe(true);
    expect(current.isEmpty).toBe(false);
    expect(current.header.subtitle).toBe("");
  });

  it("archives instead when asked, and deletes nothing", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "delete"));
    act(() => result.current.onDialogConfirm());
    expect(remove.mutate).not.toHaveBeenCalled();
    expect(change.mutate).toHaveBeenCalledWith({ id: "e1", action: "archive" }, expect.any(Object));
    expect(result.current.dialog).toBeNull();
  });

  it("hides one with bookings to come instead of deleting it", () => {
    data.real = [{ ...kayak, future: 2 }];
    const result = render();
    act(() => result.current.onRowAction({ ...kayak, future: 2 }, "delete"));
    act(() => result.current.onDialogConfirm());
    expect(change.mutate).toHaveBeenCalledWith({ id: "e1", action: "hide" }, expect.any(Object));
  });

  it.each(["hide", "show", "pause", "resume", "archive", "unarchive"] as const)("%s changes it in itin and says so", (action) => {
    const result = render();
    act(() => result.current.onRowAction(kayak, action));

    expect(change.mutate).toHaveBeenCalledWith({ id: "e1", action }, expect.any(Object));
    change.mutate.mock.calls[0][1].onSuccess();
    expect(toast.success).toHaveBeenCalledWith(doneMessage(action, "Lagoon kayak"));
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("says what's missing when resuming would put an incomplete one live, and offers to fix it", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "resume"));

    change.mutate.mock.calls[0][1].onError({
      response: { status: 422, data: { detail: { message: "Add the missing details", missing: ["photo", "pin"] } } },
    });
    expect(toast.error).toHaveBeenCalledWith("Add a photo and a map pin before it goes live", expect.any(Object));
    toast.error.mock.calls[0][1].action.onClick();
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/new?id=e1");
  });

  it("passes on itin's reason when an action is refused", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "hide"));
    change.mutate.mock.calls[0][1].onError({
      response: { status: 409, data: { detail: { message: "Only a live listing can be hidden or paused" } } },
    });
    expect(toast.error).toHaveBeenCalledWith("Only a live listing can be hidden or paused");
  });

  it("duplicates it and opens the copy in the builder", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "duplicate"));

    expect(copy.mutate).toHaveBeenCalledWith("e1", expect.any(Object));
    copy.mutate.mock.calls[0][1].onSuccess({ id: "e2" });
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/new?id=e2");
    expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/^Copied Lagoon kayak/));
  });

  it("changes the selected ones together and says which were skipped", () => {
    const result = render();
    act(() => result.current.selection.onToggleRow("e1"));
    act(() => result.current.selection.onBulk("pause"));

    expect(bulk.mutate).toHaveBeenCalledWith({ ids: ["e1"], action: "pause" }, expect.any(Object));
    expect(result.current.selection.count).toBe(0);
    bulk.mutate.mock.calls[0][1].onSuccess({ updated: ["e1"], skipped: [] });
    expect(toast.success).toHaveBeenCalledWith("1 experience paused");
    bulk.mutate.mock.calls[0][1].onSuccess({
      updated: [],
      skipped: [{ id: "e1", reason: "Only a live listing can be hidden or paused" }],
    });
    expect(toast.warning).toHaveBeenCalledWith("Nothing changed", {
      description: "1 experience skipped: Only a live listing can be hidden or paused.",
    });
  });

  it("edits a real experience in the builder", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "edit"));
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/listings/new?id=e1");
  });

  it("deletes the experience in itin and says so", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "delete"));
    act(() => result.current.onDialogDelete());

    expect(remove.mutate).toHaveBeenCalledWith("e1", expect.any(Object));
    remove.mutate.mock.calls[0][1].onSuccess();
    expect(toast.success).toHaveBeenCalledWith("Lagoon kayak is deleted");
    expect(result.current.dialog).toBeNull();
  });

  it("passes on itin's reason when it can't delete", () => {
    const result = render();
    act(() => result.current.onRowAction(kayak, "delete"));
    act(() => result.current.onDialogDelete());

    remove.mutate.mock.calls[0][1].onError({ response: { data: { detail: "This experience has bookings, so it can't be deleted." } } });
    expect(toast.error).toHaveBeenCalledWith("This experience has bookings, so it can't be deleted.");
  });
});

describe("messages", () => {
  it("puts several skip reasons together once each", () => {
    expect(
      bulkMessage("archive", {
        updated: ["a", "b"],
        skipped: [
          { id: "c", reason: "Experience not found" },
          { id: "d", reason: "Experience not found" },
        ],
      }),
    ).toEqual({ title: "2 experiences archived", description: "2 experiences skipped: Experience not found." });
  });

  it("tells the host a restored one still needs publishing", () => {
    expect(doneMessage("unarchive", "Lagoon kayak")).toBe("Lagoon kayak is restored. Publish it from the editor when you're ready");
  });
});
