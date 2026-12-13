import { describe, expect, it } from "vitest";

import type { Category } from "@/lib/queries/categories";

import { blankDraft } from "./listing-draft";
import { blankTicket } from "./listing-pricing";
import type { ListingDraft } from "./listing-draft.types";
import { draftFromExperience, interestTags, namesFromTags, orderedPhotos, toDraftPayload, toExperiencePayload } from "./listing-payload";

const cat = (id: number, slug: string, text: string, children: Category[] = []): Category => ({
  id, parent_id: null, slug, text, category_type: "interest", is_active: true, children,
});
const TREE = [
  cat(1, "nature-outdoors", "Nature & outdoors", [cat(2, "beaches-waterfronts", "Beaches & waterfronts")]),
  cat(3, "food-drinks", "Local food & drinks", [cat(4, "cooking-class", "Cooking class")]),
];

const NO_PRICING = { prices: [], addons: [], rules: [] };

const draft = (over: Partial<ListingDraft> = {}): ListingDraft => ({
  ...blankDraft(),
  title: " Lagoon kayak and breakfast ",
  hook: "Paddle at sunrise",
  desc: "We meet at the jetty.",
  cats: ["Nature & outdoors"],
  subs: ["Beaches & waterfronts"],
  city: "Lagos",
  locations: [{ name: "Five Cowries jetty", lat: 6.44, lng: 3.42 }],
  cue: "The blue gate",
  meetPhoto: "https://res.cloudinary.com/demo/gate.jpg",
  whenType: "recurring",
  days: ["Sat", "Sun"],
  every: 2,
  slots: ["07:30", " "],
  dur: "3",
  minG: "2",
  maxG: "8",
  pricing: { tickets: [blankTicket({ label: "Adult", amount: "15000" })], addons: [], discounts: [] },
  inc: ["Breakfast", ""],
  exc: ["Transport"],
  bring: ["Sunscreen"],
  fitness: "moderate",
  agePolicy: "minimum_age",
  ageMin: "12",
  access: "not_suitable",
  accessNote: "Steps down to the water",
  refund: "full_refund_until",
  refundHours: "24",
  weather: true,
  languages: ["en", "pcm"],
  pickup: true,
  pickupNote: "Hotels in Lekki",
  photos: ["a", "b", "c"],
  cover: 1,
  area: "Lekki",
  tags: ["Golden hour", "Small group"],
  swim: "You need to swim 50 metres",
  diet: ["Halal"],
  wear: ["Clothes that can get wet", " "],
  quote: "I'll be in the yellow life jacket",
  ...over,
});

describe("toExperiencePayload", () => {
  it("turns a repeating experience into what itin stores", () => {
    expect(toExperiencePayload(draft(), TREE, "2026-11-10")).toEqual({
      title: "Lagoon kayak and breakfast",
      status: "ACTIVE",
      headline: "Paddle at sunrise",
      description: "We meet at the jetty.",
      city: "Lagos",
      country: "Nigeria",
      currency: "NGN",
      latitude: 6.44,
      longitude: 3.42,
      duration_minutes: 180,
      group_size_min: 2,
      group_size_max: 8,
      interest_tags: ["nature-outdoors", "beaches-waterfronts"],
      schedule_type: "recurring",
      event_start_date: null,
      recurrence_type: "weekly",
      recurrence_interval: 2,
      recurrence_days: ["sat", "sun"],
      recurrence_start_date: "2026-11-10",
      recurrence_end_type: "never",
      recurrence_end_date: null,
      start_times: ["07:30"],
      cover_image_url: "b",
      images: ["b", "a", "c"],
      meeting_landmark: "Five Cowries jetty",
      meeting_instructions: "The blue gate",
      meeting_photo_url: "https://res.cloudinary.com/demo/gate.jpg",
      locations: [{ name: "Five Cowries jetty", latitude: 6.44, longitude: 3.42 }],
      whats_included: ["Breakfast"],
      whats_not_included: ["Transport"],
      what_to_bring_items: ["Sunscreen"],
      fitness_level: "moderate",
      age_policy: "minimum_age",
      min_age: 12,
      accessibility: "not_suitable",
      accessibility_note: "Steps down to the water",
      weather_dependent: true,
      languages: ["en", "pcm"],
      pickup_available: true,
      pickup_note: "Hotels in Lekki",
      refund_policy: "full_refund_until",
      free_cancellation_hours: 24,
      area: "Lekki",
      tags: ["Golden hour", "Small group"],
      swim_requirement: "You need to swim 50 metres",
      dietary_options: ["Halal"],
      what_to_wear_items: ["Clothes that can get wet"],
      host_note: "I'll be in the yellow life jacket",
    });
  });

  it("sends the optional extras as empty when the host skipped them", () => {
    const payload = toExperiencePayload(draft({ area: "", tags: [], swim: " ", diet: [], wear: [""], quote: "" }), TREE, "2026-11-10");
    expect(payload).toMatchObject({ area: null, tags: [], swim_requirement: null, dietary_options: [], what_to_wear_items: [], host_note: null });
  });

  it("sends a one-off's date, and stops a repeating schedule on its end date", () => {
    const once = toExperiencePayload(draft({ whenType: "once", date: "2026-12-05", slots: ["16:00"] }), TREE, "2026-11-10");
    expect(once).toMatchObject({ schedule_type: "one_off", event_start_date: "2026-12-05", start_times: ["16:00"], recurrence_type: null });
    const ending = toExperiencePayload(draft({ until: "2027-03-31" }), TREE, "2026-11-10");
    expect(ending).toMatchObject({ recurrence_end_type: "on_date", recurrence_end_date: "2027-03-31" });
  });

  it("sends no schedule for an experience guests ask about", () => {
    expect(toExperiencePayload(draft({ whenType: "request" }), TREE, "2026-11-10")).toMatchObject({
      schedule_type: null,
      recurrence_type: null,
      start_times: null,
    });
  });

  it("leaves out an age the policy doesn't use, hours a refund doesn't need, and free text that isn't a choice", () => {
    const payload = toExperiencePayload(
      draft({ agePolicy: "all_ages", refund: "non_refundable", fitness: "Easy, light walking" as ListingDraft["fitness"] }),
      TREE,
      "2026-11-10",
    );
    expect(payload).toMatchObject({ min_age: null, free_cancellation_hours: null, fitness_level: null });
  });

  it("sends every location, main meeting point first, pinned at the first one on the map", () => {
    const payload = toExperiencePayload(
      draft({ locations: [{ name: "the old fig tree", lat: null, lng: null }, { name: "Freedom Park", lat: 6.45, lng: 3.39 }, { name: "Tinubu Square", lat: 6.46, lng: 3.38 }] }),
      TREE,
      "2026-11-10",
    );
    expect(payload).toMatchObject({ meeting_landmark: "Freedom Park, the old fig tree, Tinubu Square", latitude: 6.45, longitude: 3.39 });
    expect(payload.locations).toEqual([
      { name: "Freedom Park", latitude: 6.45, longitude: 3.39 },
      { name: "the old fig tree", latitude: null, longitude: null },
      { name: "Tinubu Square", latitude: 6.46, longitude: 3.38 },
    ]);
    expect(toExperiencePayload(draft({ locations: [] }), TREE, "2026-11-10")).toMatchObject({ meeting_landmark: null, latitude: null, longitude: null, locations: [] });
  });

  it("keeps within itin's limits", () => {
    const payload = toExperiencePayload(draft({ locations: [{ name: "x".repeat(200), lat: 1, lng: 1 }], inc: Array(12).fill("y".repeat(200)) }), TREE, "2026-11-10");
    expect(payload.meeting_landmark).toHaveLength(120);
    expect(payload.whats_included).toHaveLength(10);
    expect(payload.whats_included[0]).toHaveLength(140);
  });
});

describe("toDraftPayload", () => {
  it("saves a whole schedule as it is, but not live", () => {
    const payload = toDraftPayload(draft(), TREE, "2026-11-10");
    expect(payload).toEqual({ ...toExperiencePayload(draft(), TREE, "2026-11-10"), status: "INACTIVE" });
  });

  it("keeps a draft a draft", () => {
    expect(toDraftPayload(draft(), TREE, "2026-11-10", "DRAFT")).toMatchObject({ status: "DRAFT" });
  });

  it("leaves out half a schedule, which itin would refuse", () => {
    const empty = {
      schedule_type: null, event_start_date: null, recurrence_type: null, recurrence_interval: null, recurrence_days: null,
      recurrence_start_date: null, recurrence_end_type: null, recurrence_end_date: null, start_times: null,
    };
    expect(toDraftPayload(draft({ whenType: "once", date: "", slots: ["16:00"] }), TREE, "2026-11-10")).toMatchObject(empty);
    expect(toDraftPayload(draft({ whenType: "once", date: "2026-12-05", slots: [] }), TREE, "2026-11-10")).toMatchObject(empty);
    expect(toDraftPayload(draft({ days: [] }), TREE, "2026-11-10")).toMatchObject(empty);
    expect(toDraftPayload(draft({ whenType: "once", date: "2026-12-05", slots: ["16:00"] }), TREE, "2026-11-10")).toMatchObject({
      schedule_type: "one_off",
      event_start_date: "2026-12-05",
      status: "INACTIVE",
    });
  });
});

describe("helpers", () => {
  it("finds category slugs by name, and nothing for a category itin doesn't have", () => {
    expect(interestTags(TREE, ["Nature & outdoors"], [])).toEqual(["nature-outdoors"]);
    expect(interestTags(TREE, ["Water activity"], ["Kayak and canoe"])).toEqual([]);
  });

  it("sends every category picked, each followed by its subcategories", () => {
    expect(interestTags(TREE, ["Nature & outdoors", "Local food & drinks"], ["Cooking class", "Beaches & waterfronts"])).toEqual([
      "nature-outdoors", "beaches-waterfronts", "food-drinks", "cooking-class",
    ]);
  });

  it("reads slugs back into names, a subcategory bringing its category with it", () => {
    expect(namesFromTags(TREE, ["cooking-class", "nature-outdoors", "unknown"])).toEqual({
      cats: ["Local food & drinks", "Nature & outdoors"],
      subs: ["Cooking class"],
    });
  });

  it("puts the cover first", () => {
    expect(orderedPhotos({ photos: ["a", "b", "c"], cover: 2 })).toEqual(["c", "a", "b"]);
    expect(orderedPhotos({ photos: [], cover: 0 })).toEqual([]);
  });
});

describe("draftFromExperience", () => {
  it("reads an experience back into the builder", () => {
    const d = draftFromExperience(
      {
        id: "e1",
        status: "INACTIVE",
        title: "Lagoon kayak",
        headline: "Paddle at sunrise",
        interest_tags: ["nature-outdoors", "beaches-waterfronts"],
        city: "Lagos",
        latitude: 6.44,
        longitude: 3.42,
        meeting_landmark: "Five Cowries jetty",
        schedule_type: "recurring",
        recurrence_days: ["sat"],
        recurrence_interval: 2,
        start_times: ["07:30:00"],
        duration_minutes: 90,
        group_size_max: 8,
        whats_included: ["Breakfast"],
        fitness_level: "moderate",
        age_policy: "adults_only",
        accessibility: "not_suitable",
        refund_policy: "full_refund_until",
        free_cancellation_hours: 48,
        images: ["a", "b"],
        area: "Lekki",
        tags: ["Golden hour"],
        swim_requirement: "No swimming needed",
        dietary_options: ["Vegetarian"],
        what_to_wear_items: ["Sandals"],
        host_note: "See you at the jetty",
      },
      TREE,
      { prices: [{ id: "t1", label: "Adult", amount: "15000.00", pricing_unit: "per_person", guest_type: "adult" }, { id: "t2", label: "Private group", amount: "60000.00", pricing_unit: "per_booking" }], addons: [], rules: [] },
    );
    expect(d).toMatchObject({
      editingId: "e1",
      title: "Lagoon kayak",
      cats: ["Nature & outdoors"],
      subs: ["Beaches & waterfronts"],
      locations: [{ name: "Five Cowries jetty", lat: 6.44, lng: 3.42 }],
      whenType: "recurring",
      days: ["Sat"],
      every: 2,
      slots: ["07:30"],
      dur: "1.5",
      maxG: "8",
      pricing: expect.objectContaining({
        tickets: [expect.objectContaining({ id: "t1", label: "Adult", amount: "15000", guest: "adult" }), expect.objectContaining({ id: "t2", label: "Private group", amount: "60000", unit: "per_booking" })],
      }),
      area: "Lekki",
      tags: ["Golden hour"],
      swim: "No swimming needed",
      diet: ["Vegetarian"],
      wear: ["Sandals"],
      quote: "See you at the jetty",
      inc: ["Breakfast"],
      exc: [""],
      fitness: "moderate",
      agePolicy: "adults_only",
      access: "not_suitable",
      refund: "full_refund_until",
      refundHours: "48",
      photos: ["a", "b"],
      cover: 0,
    });
  });

  it("reads every saved location back, in order", () => {
    const d = draftFromExperience(
      {
        id: "e3",
        status: "ACTIVE",
        title: "Island walk",
        meeting_landmark: "Freedom Park, Tinubu Square",
        latitude: 6.45,
        longitude: 3.39,
        locations: [
          { name: "Freedom Park", latitude: 6.45, longitude: 3.39 },
          { name: "Tinubu Square", latitude: 6.46, longitude: 3.38 },
        ],
      },
      [],
      { prices: [], addons: [], rules: [] },
    );
    expect(d.locations).toEqual([
      { name: "Freedom Park", lat: 6.45, lng: 3.39 },
      { name: "Tinubu Square", lat: 6.46, lng: 3.38 },
    ]);
  });

  it("treats an experience with no schedule as on request, and ignores values the builder doesn't offer", () => {
    const d = draftFromExperience({ id: "e2", status: "ACTIVE", title: "Pottery", fitness_level: "extreme", cover_image_url: "c" }, [], NO_PRICING);
    expect(d).toMatchObject({ whenType: "request", fitness: "", photos: ["c"], cats: [], subs: [], tags: [], wear: [""], quote: "" });
    expect(d.pricing.tickets).toMatchObject([{ label: "Adult", amount: "" }]);
  });
});

describe("pickup", () => {
  it("is saved as off while the host hasn't said where they can pick up, so the save isn't refused", () => {
    const payload = toExperiencePayload(draft({ pickupNote: "  " }), TREE, "2026-11-10");
    expect(payload).toMatchObject({ pickup_available: false, pickup_note: null });
  });

  it("drops the note once pickup is turned off", () => {
    const payload = toExperiencePayload(draft({ pickup: false }), TREE, "2026-11-10");
    expect(payload).toMatchObject({ pickup_available: false, pickup_note: null });
  });
});

describe("country, currency and a custom cancellation policy", () => {
  it("saves the country the host picked and the currency the listing already had", () => {
    const payload = toExperiencePayload(draft({ country: "Ghana", currency: "GHS" }), TREE, "2026-12-01");
    expect(payload).toMatchObject({ country: "Ghana", currency: "GHS" });
    expect(toExperiencePayload(draft(), TREE, "2026-12-01")).toMatchObject({ country: "Nigeria", currency: "NGN" });
  });

  it("opens an edit with the listing's country and currency, not Nigeria and naira", () => {
    const d = draftFromExperience({ id: "e3", status: "ACTIVE", title: "Cape walk", country: "South Africa", currency: "ZAR" }, [], NO_PRICING);
    expect(d).toMatchObject({ country: "South Africa", currency: "ZAR" });
  });

  it("never saves less than 24 hours of notice", () => {
    expect(toExperiencePayload(draft({ refundHours: "6" }), TREE, "2026-12-01")).toMatchObject({ free_cancellation_hours: 24 });
    expect(toExperiencePayload(draft({ refundHours: "" }), TREE, "2026-12-01")).toMatchObject({ free_cancellation_hours: 24 });
    expect(toExperiencePayload(draft({ refundHours: "72" }), TREE, "2026-12-01")).toMatchObject({ free_cancellation_hours: 72 });
  });

  it("keeps the custom policy Helm set instead of turning it into a 24 hour full refund", () => {
    const exp = { id: "e4", status: "ACTIVE" as const, title: "Dinner", refund_policy: "custom", free_cancellation_hours: null };
    const d = draftFromExperience(exp, [], NO_PRICING);
    expect(d.refund).toBe("custom");
    expect(toExperiencePayload(d, TREE, "2026-12-01")).toMatchObject({ refund_policy: "custom", free_cancellation_hours: null });
  });
});
