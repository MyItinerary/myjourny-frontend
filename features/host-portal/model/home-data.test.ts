import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useHostHome } from "./home-data";
import type { HostBooking } from "./bookings.types";
import type { HostListing } from "./listings.types";

const state = vi.hoisted(() => ({
  user: null as { fullName: string | null } | null,
  access: "approved" as string,
  listings: { listings: [] as unknown[], loading: false, failed: false },
  bookings: { bookings: [] as unknown[], loading: false },
}));
vi.mock("@/lib/auth/session-store", () => ({ useSession: () => ({ user: state.user }) }));
vi.mock("./host-access", () => ({ useHostAccess: () => state.access }));
vi.mock("./earnings-data", () => ({ useHostEarnings: () => ({ data: undefined }) }));
vi.mock("./bookings-data", () => ({ useHostBookings: () => state.bookings }));
vi.mock("./listings-data", () => ({
  isSample: (preview: string | null) => preview === "full" && process.env.NODE_ENV !== "production",
  useHostListings: () => state.listings,
}));

const TODAY = "2026-09-19";
const listing = { id: "l1", imageUrl: "", title: "Kayak", sub: "Lagos", cat: "", subcat: "", status: "Live", price: 10000, next: "-", bookings: "-", rating: "-", future: 0 } as HostListing;
const booking = { id: "b1", tab: "Upcoming", listing: "Kayak", guests: 2, sortDate: "2026-09-20", netValue: 5000 } as HostBooking;
const home = (preview: string | null = null, today: string | null = TODAY) => renderHook(() => useHostHome(preview, today)).result.current;

beforeEach(() => {
  state.user = { fullName: "Tunde Bakare" };
  state.access = "approved";
  state.listings = { listings: [], loading: false, failed: false };
  state.bookings = { bookings: [], loading: false };
});
afterEach(() => vi.unstubAllEnvs());

describe("useHostHome", () => {
  it("is the new-host Home only when nothing is listed and nothing is booked", () => {
    expect(home().state).toEqual({ kind: "empty" });
    expect(home().firstName).toBe("Tunde");
  });

  it("is the full Home for a host with a listing, even a draft", () => {
    state.listings.listings = [{ ...listing, status: "Draft" }];
    expect(home().state.kind).toBe("full");
  });

  it("is the full Home for a host with bookings but no listings left", () => {
    state.bookings.bookings = [booking];
    expect(home().state.kind).toBe("full");
  });

  it("never shows the new-host Home while it is still finding out", () => {
    state.listings.loading = true;
    expect(home().state).toEqual({ kind: "loading" });
    state.listings.loading = false;
    state.bookings.loading = true;
    expect(home().state.kind).toBe("loading");
    state.bookings.loading = false;
    state.access = "checking";
    expect(home().state.kind).toBe("loading");
    state.access = "approved";
    expect(home("", null).state.kind).toBe("loading");
  });

  it("says so when the listings couldn't load, rather than showing the new-host Home", () => {
    state.listings.failed = true;
    expect(home().state).toEqual({ kind: "loading", failed: true });
  });

  it("shows the sample Home for ?preview=full", () => {
    expect(home("full").state.kind).toBe("full");
  });

  it("ignores the preview in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(home("full").state.kind).toBe("empty");
  });

  it("has no first name without one on the account", () => {
    state.user = { fullName: null };
    expect(home().firstName).toBeNull();
    state.user = null;
    expect(home().firstName).toBeNull();
  });
});
