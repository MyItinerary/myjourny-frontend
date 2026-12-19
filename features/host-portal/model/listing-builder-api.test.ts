import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { builderHandlers, CLOUDINARY, FREEDOM_PARK } from "@/test/msw/host-builder";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import {
  fetchListingForEdit,
  fetchPlacePin,
  searchPlaces,
  uploadPhoto,
  useInterestTree,
  usePlaceSearch,
  useSaveListing,
} from "./listing-builder-api";
import { blankDraft } from "./listing-draft";
import { blankAddon, blankDiscount, blankPricing, blankTicket, pricingFromApi } from "./listing-pricing";
import type { ApiPricing, DraftPricing } from "./listing-pricing.types";
import { toExperiencePayload } from "./listing-payload";

beforeEach(() => server.use(...builderHandlers()));

const payload = toExperiencePayload({ ...blankDraft(), title: "Lagoon kayak" }, [], "2026-11-10");

describe("place search", () => {
  it("asks itin (Google) for places in the listing's city, in one search session", async () => {
    let asked = "";
    server.use(
      http.get(apiUrl("/geo/places/autocomplete"), ({ request }) => {
        asked = request.url;
        return HttpResponse.json([{ place_id: "p1", name: "Freedom Park", area: "Old Broad Street, Lagos" }, { place_id: "p2", name: "Tafawa Balewa Square", area: null }]);
      }),
    );
    expect(await searchPlaces("freedom", "Lagos", "s1")).toEqual([
      { placeId: "p1", name: "Freedom Park", area: "Old Broad Street, Lagos" },
      { placeId: "p2", name: "Tafawa Balewa Square", area: "" },
    ]);
    const params = new URL(asked).searchParams;
    expect([params.get("q"), params.get("city"), params.get("session")]).toEqual(["freedom", "Lagos", "s1"]);
  });

  it("looks up a picked place's pin in the same session", async () => {
    let session = "";
    server.use(
      http.get(apiUrl("/geo/places/:id"), ({ request }) => {
        session = new URL(request.url).searchParams.get("session") ?? "";
        return HttpResponse.json({ place_id: "p1", latitude: 6.45, longitude: 3.39 });
      }),
    );
    expect(await fetchPlacePin("p1", "s1")).toEqual({ lat: 6.45, lng: 3.39 });
    expect(session).toBe("s1");
  });

  it("reads the city and neighbourhood Google puts a picked place in, when it says", async () => {
    server.use(
      http.get(apiUrl("/geo/places/:id"), () =>
        HttpResponse.json({ place_id: "p2", latitude: 9.07, longitude: 7.42, city: "Abuja", district: "Jabi" }),
      ),
    );
    expect(await fetchPlacePin("p2", "s1")).toEqual({ lat: 9.07, lng: 7.42, city: "Abuja", district: "Jabi" });
  });

  it("waits for three letters", async () => {
    const short = renderHookWithProviders(() => usePlaceSearch("fr", "Lagos", "s"));
    expect(short.result.current.fetchStatus).toBe("idle");
    const { result } = renderHookWithProviders(() => usePlaceSearch("freedom", "Lagos", "s"));
    await waitFor(() => expect(result.current.data?.[0]).toMatchObject({ name: FREEDOM_PARK.name, placeId: FREEDOM_PARK.placeId }));
  });
});

describe("uploads", () => {
  it("signs with itin and returns the Cloudinary link", async () => {
    expect(await uploadPhoto(new File(["kayak.jpg"], "kayak.jpg", { type: "image/jpeg" }))).toBe(`${CLOUDINARY}photo-1.jpg`);
  });

  it("fails when Cloudinary refuses", async () => {
    server.use(http.post("https://api.cloudinary.com/v1_1/demo/image/upload", () => new HttpResponse(null, { status: 400 })));
    await expect(uploadPhoto(new File(["x"], "x.jpg"))).rejects.toThrow("Photo upload failed");
  });
});

describe("categories", () => {
  it("is ready once the request finishes, even with none", async () => {
    const { result } = renderHookWithProviders(() => useInterestTree());
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.tree).toEqual([]);
  });
});

const adult = blankTicket({ label: "Adult", amount: "15000", guest: "adult" });
const priced = (over: Partial<DraftPricing> = {}): DraftPricing => ({ tickets: [adult], addons: [], discounts: [], ...over });
const SAVED = { id: "e1", status: "ACTIVE", title: "Lagoon kayak" };

describe("saving", () => {
  it("loads an experience and its pricing for editing", async () => {
    const pricing = { prices: [{ id: "p1", label: "Adult", amount: "9000.00", pricing_unit: "per_person" }], addons: [], rules: [] };
    server.use(
      http.get(apiUrl("/guide/experiences/e1"), () => HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Kayak" })),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json(pricing)),
    );
    expect(await fetchListingForEdit("e1")).toEqual({ experience: { id: "e1", status: "ACTIVE", title: "Kayak" }, pricing });
  });

  it("creates a new experience with its tickets, add-ons and discounts in the one request", async () => {
    let sent: Record<string, unknown> = {};
    server.use(
      http.post(apiUrl("/experiences/"), async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(SAVED, { status: 201 });
      }),
    );
    const child = blankTicket({ label: "Child", amount: "5000", guest: "child" });
    const pricing = priced({
      tickets: [adult, child],
      addons: [blankAddon({ label: "Lunch", amount: "3000", unit: "per_person" })],
      discounts: [blankDiscount({ kind: "group", minGuests: "4", percentOff: "10" }), blankDiscount({ kind: "day_of_week", ticketKey: child.key, days: [5, 6], amount: "7000" })],
    });
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: null, payload, pricing }));
    expect(sent).toMatchObject({
      title: "Lagoon kayak",
      prices: [
        { label: "Adult", amount: 15000, pricing_unit: "per_person", guest_type: "adult" },
        { label: "Child", amount: 5000, pricing_unit: "per_person", guest_type: "child" },
      ],
      addons: [{ label: "Lunch", amount: 3000, pricing_unit: "per_person" }],
      price_rules: [
        { kind: "group", min_guests: 4, percent_off: 10 },
        { kind: "day_of_week", ticket_index: 1, days_of_week: [5, 6], unit_amount: 7000 },
      ],
    });
  });

  it("saves for later with no tickets while no price is set yet", async () => {
    let created: Record<string, unknown> | null = null;
    server.use(
      http.post(apiUrl("/experiences/"), async ({ request }) => {
        created = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...SAVED, status: "INACTIVE" }, { status: 201 });
      }),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: null, payload, pricing: blankPricing() }));
    expect(created).toMatchObject({ prices: [], addons: [], price_rules: [] });
  });

  it("saves an edit without touching pricing that did not change", async () => {
    const calls: string[] = [];
    const saved: ApiPricing = { prices: [{ id: "p1", label: "Adult", amount: "15000.00", pricing_unit: "per_person", guest_type: "adult" }], addons: [], rules: [] };
    server.use(
      http.put(apiUrl("/experiences/e1"), () => (calls.push("put"), HttpResponse.json(SAVED))),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json(saved)),
      http.patch(apiUrl("/experiences/e1/prices/p1"), () => (calls.push("patch"), HttpResponse.json({}))),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: "e1", payload, pricing: pricingFromApi(saved) }));
    expect(calls).toEqual(["put"]);
    const edited = pricingFromApi(saved);
    edited.tickets[0].amount = "18000";
    await act(() => result.current.mutateAsync({ id: "e1", payload, pricing: edited }));
    expect(calls).toEqual(["put", "put", "patch"]);
  });

  it("adds a ticket and a day rate that points at it, by the new ticket's id", async () => {
    const calls: string[] = [];
    const saved: ApiPricing = { prices: [{ id: "p1", label: "Adult", amount: "15000.00", pricing_unit: "per_person", guest_type: "adult" }], addons: [], rules: [] };
    server.use(
      http.put(apiUrl("/experiences/e1"), () => HttpResponse.json(SAVED)),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json(saved)),
      http.post(apiUrl("/experiences/e1/prices"), async ({ request }) => {
        calls.push(`ticket ${JSON.stringify(await request.json())}`);
        return HttpResponse.json({ id: "p9" }, { status: 201 });
      }),
      http.post(apiUrl("/experiences/e1/price-rules"), async ({ request }) => {
        calls.push(`rule ${JSON.stringify(await request.json())}`);
        return HttpResponse.json({ id: "r1" }, { status: 201 });
      }),
    );
    const draft = pricingFromApi(saved);
    const student = blankTicket({ label: "Student", amount: "9000", guest: "student" });
    draft.tickets.push(student);
    draft.discounts.push(blankDiscount({ kind: "day_of_week", ticketKey: student.key, days: [6], amount: "11000" }));
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: "e1", payload, pricing: draft }));
    expect(calls).toEqual([
      'ticket {"label":"Student","amount":9000,"pricing_unit":"per_person","guest_type":"student"}',
      'rule {"kind":"day_of_week","days_of_week":[6],"unit_amount":11000,"experience_price_id":"p9"}',
    ]);
  });

  it("deletes a ticket the host removed, and archives it when bookings still use it", async () => {
    const calls: string[] = [];
    const saved: ApiPricing = {
      prices: [
        { id: "p1", label: "Adult", amount: "15000.00", pricing_unit: "per_person", guest_type: "adult" },
        { id: "p2", label: "Child", amount: "5000.00", pricing_unit: "per_person", guest_type: "child" },
        { id: "p3", label: "Student", amount: "9000.00", pricing_unit: "per_person", guest_type: "student" },
      ],
      addons: [],
      rules: [],
    };
    server.use(
      http.put(apiUrl("/experiences/e1"), () => HttpResponse.json(SAVED)),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json(saved)),
      http.delete(apiUrl("/experiences/e1/prices/p2"), () => (calls.push("delete p2"), new HttpResponse(null, { status: 204 }))),
      http.delete(apiUrl("/experiences/e1/prices/p3"), () => (calls.push("delete p3"), HttpResponse.json({ detail: "has bookings" }, { status: 409 }))),
      http.patch(apiUrl("/experiences/e1/prices/p3"), async ({ request }) => (calls.push(`patch p3 ${JSON.stringify(await request.json())}`), HttpResponse.json({}))),
    );
    const draft = pricingFromApi(saved);
    draft.tickets = [draft.tickets[0]];
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: "e1", payload, pricing: draft }));
    expect(calls).toEqual(["delete p2", "delete p3", 'patch p3 {"is_active":false}']);
  });
});
