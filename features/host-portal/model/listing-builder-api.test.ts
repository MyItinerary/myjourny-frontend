import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { builderHandlers, CLOUDINARY, FREEDOM_PARK } from "@/test/msw/host-builder";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { fetchListingForEdit, searchPlaces, uploadPhoto, useInterestTree, usePlaceSearch, useSaveListing } from "./listing-builder-api";
import { blankDraft } from "./listing-draft";
import { toExperiencePayload } from "./listing-payload";

beforeEach(() => server.use(...builderHandlers()));

const payload = toExperiencePayload({ ...blankDraft(), title: "Lagoon kayak" }, [], "2026-11-10");

describe("place search", () => {
  it("finds places in Nigeria with their map pins", async () => {
    let asked = "";
    server.use(
      http.get("https://nominatim.openstreetmap.org/search", ({ request }) => {
        asked = request.url;
        return HttpResponse.json([{ display_name: "Freedom Park, Old Broad Street, Lagos Island, Lagos", lat: "6.45", lon: "3.39" }]);
      }),
    );
    expect(await searchPlaces("freedom", "Lagos")).toEqual([{ name: "Freedom Park", area: "Old Broad Street, Lagos Island", lat: 6.45, lng: 3.39 }]);
    expect(new URL(asked).searchParams.get("q")).toBe("freedom, Lagos");
    expect(new URL(asked).searchParams.get("countrycodes")).toBe("ng");
  });

  it("searches the country given, and everywhere when it isn't one we list", async () => {
    const asked: string[] = [];
    server.use(
      http.get("https://nominatim.openstreetmap.org/search", ({ request }) => {
        asked.push(request.url);
        return HttpResponse.json([]);
      }),
    );
    await searchPlaces("accra mall", "", "gh");
    await searchPlaces("kampala", "", "");
    expect(new URL(asked[0]).searchParams.get("countrycodes")).toBe("gh");
    expect(new URL(asked[1]).searchParams.has("countrycodes")).toBe(false);
  });

  it("searches all of Nigeria when no city is given, and reads the city and neighbourhood a place is in", async () => {
    let asked = "";
    server.use(
      http.get("https://nominatim.openstreetmap.org/search", ({ request }) => {
        asked = request.url;
        return HttpResponse.json([
          { name: "Jabi Lake", display_name: "Jabi Lake, Jabi, Abuja", lat: "9.07", lon: "7.42", address: { city: "Abuja", suburb: "Jabi" } },
        ]);
      }),
    );
    expect(await searchPlaces("jabi lake", "")).toEqual([{ name: "Jabi Lake", area: "Jabi, Abuja", lat: 9.07, lng: 7.42, city: "Abuja", district: "Jabi" }]);
    expect(new URL(asked).searchParams.get("q")).toBe("jabi lake");
    expect(new URL(asked).searchParams.get("addressdetails")).toBe("1");
  });

  it("waits for three letters", async () => {
    const short = renderHookWithProviders(() => usePlaceSearch("fr", "Lagos"));
    expect(short.result.current.fetchStatus).toBe("idle");
    const { result } = renderHookWithProviders(() => usePlaceSearch("freedom", "Lagos"));
    await waitFor(() => expect(result.current.data?.[0]).toMatchObject({ name: FREEDOM_PARK.name, lat: FREEDOM_PARK.lat }));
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

describe("saving", () => {
  it("loads an experience and its price for editing", async () => {
    server.use(
      http.get(apiUrl("/guide/experiences/e1"), () => HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Kayak" })),
      http.get(apiUrl("/experiences/e1/pricing"), () =>
        HttpResponse.json({ prices: [{ id: "p2", amount: "60000.00", pricing_unit: "per_booking" }, { id: "p1", amount: "9000.00", pricing_unit: "per_person" }] }),
      ),
    );
    expect(await fetchListingForEdit("e1")).toEqual({
      experience: { id: "e1", status: "ACTIVE", title: "Kayak" },
      prices: { price: 9000, privatePrice: 60000 },
    });
  });

  it("creates a new experience with its Adult ticket and private group price", async () => {
    let sent: Record<string, unknown> = {};
    server.use(
      http.post(apiUrl("/experiences/"), async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Lagoon kayak" }, { status: 201 });
      }),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: null, payload, price: 15000, privatePrice: 60000 }));
    expect(sent).toMatchObject({
      title: "Lagoon kayak",
      prices: [
        { label: "Adult", amount: 15000, pricing_unit: "per_person" },
        { label: "Private group", amount: 60000, pricing_unit: "per_booking" },
      ],
    });
  });

  it("saves an edit, and changes the ticket only when the price changed", async () => {
    const calls: string[] = [];
    let amount = "15000.00";
    server.use(
      http.put(apiUrl("/experiences/e1"), () => {
        calls.push("put");
        return HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Lagoon kayak" });
      }),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json({ prices: [{ id: "p1", amount }] })),
      http.patch(apiUrl("/experiences/e1/prices/p1"), () => {
        calls.push("patch");
        return HttpResponse.json({});
      }),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: "e1", payload, price: 15000, privatePrice: null }));
    expect(calls).toEqual(["put"]);

    amount = "12000.00";
    await act(() => result.current.mutateAsync({ id: "e1", payload, price: 15000, privatePrice: null }));
    expect(calls).toEqual(["put", "put", "patch"]);
  });

  it("saves for later without tickets when no price is set yet", async () => {
    let created: Record<string, unknown> | null = null;
    let priced = false;
    server.use(
      http.post(apiUrl("/experiences/"), async ({ request }) => {
        created = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: "e1", status: "INACTIVE", title: "Lagoon kayak" }, { status: 201 });
      }),
      http.put(apiUrl("/experiences/e1"), () => HttpResponse.json({ id: "e1", status: "INACTIVE", title: "Lagoon kayak" })),
      http.get(apiUrl("/experiences/e1/pricing"), () => ((priced = true), HttpResponse.json({ prices: [] }))),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: null, payload, price: null, privatePrice: null }));
    expect(created).toMatchObject({ prices: [] });
    await act(() => result.current.mutateAsync({ id: "e1", payload, price: null, privatePrice: null }));
    expect(priced).toBe(false);
  });

  it("adds a ticket to an experience that has none", async () => {
    let created: unknown = null;
    server.use(
      http.put(apiUrl("/experiences/e1"), () => HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Lagoon kayak" })),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json({ prices: [] })),
      http.post(apiUrl("/experiences/e1/prices"), async ({ request }) => {
        created = await request.json();
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    await act(() => result.current.mutateAsync({ id: "e1", payload, price: 15000, privatePrice: null }));
    expect(created).toEqual({ label: "Adult", amount: 15000, pricing_unit: "per_person" });
  });

  it("adds, changes and archives the private group ticket as the host sets and clears it", async () => {
    const calls: string[] = [];
    let prices: Record<string, string>[] = [{ id: "p1", amount: "15000.00", pricing_unit: "per_person" }];
    server.use(
      http.put(apiUrl("/experiences/e1"), () => HttpResponse.json({ id: "e1", status: "ACTIVE", title: "Lagoon kayak" })),
      http.get(apiUrl("/experiences/e1/pricing"), () => HttpResponse.json({ prices })),
      http.post(apiUrl("/experiences/e1/prices"), async ({ request }) => {
        calls.push(`post ${JSON.stringify(await request.json())}`);
        return HttpResponse.json({}, { status: 201 });
      }),
      http.patch(apiUrl("/experiences/e1/prices/p2"), async ({ request }) => {
        calls.push(`patch ${JSON.stringify(await request.json())}`);
        return HttpResponse.json({});
      }),
    );
    const { result } = renderHookWithProviders(() => useSaveListing());
    const save = (privatePrice: number | null) => act(() => result.current.mutateAsync({ id: "e1", payload, price: 15000, privatePrice }));

    await save(60000);
    expect(calls).toEqual(['post {"label":"Private group","amount":60000,"pricing_unit":"per_booking"}']);

    prices = [...prices, { id: "p2", amount: "60000.00", pricing_unit: "per_booking" }];
    calls.length = 0;
    await save(60000);
    expect(calls).toEqual([]);
    await save(55000);
    expect(calls).toEqual(['patch {"amount":55000}']);
    await save(null);
    expect(calls).toEqual(['patch {"amount":55000}', 'patch {"is_active":false}']);
  });
});
