import { describe, expect, it } from "vitest";

import { blankDraft, sectionsDone } from "./listing-draft";
import { draftFromTemplate, hasContent, LISTING_TEMPLATES, templateById } from "./listing-templates";

describe("LISTING_TEMPLATES", () => {
  it("has three, each with its own id", () => {
    expect(LISTING_TEMPLATES.map((t) => t.card.id)).toEqual(["portrait-walk", "market-to-plate", "boat-morning"]);
  });

  it("uses the category and subcategory names the API serves", () => {
    // The names itin seeds (scripts/seed_interest_categories.sh). A name outside this list never reaches the API.
    const API: Record<string, string[]> = {
      "Local food & drinks": ["Street food & markets", "Cafés & coffee culture", "Bars & nightlife drinks"],
      "Culture & history": ["Museums & heritage sites", "Local traditions & festivals", "Historic neighborhoods & landmarks"],
      "Nature & outdoors": ["Hiking & trails", "Beaches & waterfronts", "Parks & green spaces"],
      "Art & creativity": ["Galleries & exhibitions", "Street art & murals", "Design & creative spaces"],
      "Wellness & calm": ["Spas & massage", "Yoga & meditation", "Quiet retreats & nature escapes"],
      "Street life": ["Markets & vendors", "Neighborhood walks", "Local hangout spots"],
      "Events & live shows": ["Concerts & festivals", "Comedy & theatre", "Sports & watch parties"],
    };
    for (const { fill, card } of LISTING_TEMPLATES) {
      for (const c of fill.cats!) expect(Object.keys(API)).toContain(c);
      for (const s of fill.subs!) expect(fill.cats!.flatMap((c) => API[c])).toContain(s);
      expect(fill.cats).toContain(card.eyebrow);
    }
  });

  it("matches the money line on each card to the group size and price it fills in", () => {
    for (const { card, fill } of LISTING_TEMPLATES) {
      const price = Number(fill.pricing!.tickets[0].amount);
      const gross = Number(fill.maxG) * price;
      expect(card.money).toBe(`${fill.maxG} guests × ₦${price.toLocaleString("en-US")} = ₦${gross.toLocaleString("en-US")}`);
    }
  });

  it("leaves where you meet, when it runs and photos to the host", () => {
    for (const { fill } of LISTING_TEMPLATES) {
      expect(fill).not.toHaveProperty("landmark");
      expect(fill).not.toHaveProperty("days");
      expect(fill).not.toHaveProperty("photos");
    }
  });
});

describe("templateById", () => {
  it("finds a template, or nothing for an id it doesn't know", () => {
    expect(templateById("boat-morning")?.card.title).toBe("Boat morning");
    expect(templateById("nope")).toBeNull();
    expect(templateById(null)).toBeNull();
  });
});

describe("draftFromTemplate", () => {
  it("fills a fresh draft, with nothing to tick", () => {
    const d = draftFromTemplate(LISTING_TEMPLATES[0]);
    expect(d.title).toBe("Golden hour portrait walk");
    expect(d.city).toBe("Lagos");
    expect(d.editingId).toBeNull();
    expect(d).not.toHaveProperty("checked");
  });

  it("fills in enough for the steps it covers, leaving the schedule, the host's own long description and the safety tick", () => {
    for (const template of LISTING_TEMPLATES) {
      const d = draftFromTemplate(template);
      expect(sectionsDone(d)).toMatchObject({ 1: false, 2: true, 4: false, 5: true, 6: true, 7: false });
      expect(sectionsDone({ ...d, safetyAgreed: true })[7]).toBe(true);
    }
  });
});

describe("hasContent", () => {
  it("is false for a blank draft and true once something is in it", () => {
    expect(hasContent(blankDraft())).toBe(false);
    expect(hasContent({ ...blankDraft(), title: "Walk" })).toBe(true);
    expect(hasContent({ ...blankDraft(), photos: ["a"] })).toBe(true);
  });
});
