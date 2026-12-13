import { describe, expect, it } from "vitest";

import { locationsFromExperience, locationsPayload, mainFirstOrder, makeMain, MAX_LOCATIONS } from "./listing-locations";

const square = { name: "Tafawa Balewa Square", lat: 6.45, lng: 3.39 };
const market = { name: "Jankara Market", lat: 6.46, lng: 3.38 };
const typed = { name: "The old bookshop", lat: null, lng: null };

describe("mainFirstOrder", () => {
  it("puts the first place on the map first and keeps the rest in the order picked", () => {
    expect(mainFirstOrder([typed, square, market])).toEqual([1, 0, 2]);
    expect(mainFirstOrder([square, typed, market])).toEqual([0, 1, 2]);
  });

  it("keeps the order picked when none is on the map", () => {
    expect(mainFirstOrder([typed, { ...typed, name: "Another" }])).toEqual([0, 1]);
    expect(mainFirstOrder([])).toEqual([]);
  });
});

describe("locationsPayload", () => {
  it("sends every place, main meeting point first, with its pin", () => {
    expect(locationsPayload([typed, square, market])).toEqual([
      { name: "Tafawa Balewa Square", latitude: 6.45, longitude: 3.39 },
      { name: "The old bookshop", latitude: null, longitude: null },
      { name: "Jankara Market", latitude: 6.46, longitude: 3.38 },
    ]);
  });

  it("trims names, drops blank ones and keeps to itin's limits", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ name: `Stop ${i + 1}`, lat: null, lng: null }));
    expect(locationsPayload(many)).toHaveLength(MAX_LOCATIONS);
    expect(locationsPayload([{ name: `  ${"x".repeat(130)} `, lat: null, lng: null }, { name: " ", lat: null, lng: null }])).toEqual([
      { name: "x".repeat(120), latitude: null, longitude: null },
    ]);
  });
});

describe("locationsFromExperience", () => {
  it("loads the saved places in order", () => {
    expect(
      locationsFromExperience({
        meeting_landmark: "Tafawa Balewa Square, Jankara Market",
        latitude: 6.45,
        longitude: 3.39,
        locations: [
          { name: "Tafawa Balewa Square", latitude: 6.45, longitude: 3.39 },
          { name: " Jankara Market ", latitude: 6.46, longitude: 3.38, city: "Lagos", area: "Lagos Island" },
          { name: "The old bookshop" },
          { name: " " },
        ],
      }),
    ).toEqual([square, market, typed]);
  });

  it("falls back to the one meeting landmark and pin for a listing saved before the list", () => {
    expect(locationsFromExperience({ meeting_landmark: "The blue gate", latitude: 6.45, longitude: 3.39, locations: null })).toEqual([
      { name: "The blue gate", lat: 6.45, lng: 3.39 },
    ]);
    expect(locationsFromExperience({ meeting_landmark: "The blue gate", locations: [] })).toEqual([{ name: "The blue gate", lat: null, lng: null }]);
    expect(locationsFromExperience({ meeting_landmark: null })).toEqual([]);
  });
});

describe("makeMain", () => {
  it("moves a place to the front", () => {
    expect(makeMain([square, typed, market], 2)).toEqual([market, square, typed]);
  });

  it("leaves the list as it is for a place that isn't there", () => {
    const list = [square, market];
    expect(makeMain(list, 5)).toBe(list);
  });
});
