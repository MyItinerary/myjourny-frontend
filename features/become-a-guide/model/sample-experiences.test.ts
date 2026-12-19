import { describe, expect, it } from "vitest";

import {
  DEFAULT_SAMPLE_EXPERIENCES,
  mapApiExperiences,
} from "./sample-experiences";

describe("sample-experiences model", () => {
  it("provides 8 default sample experiences matching Figma specifications", () => {
    expect(DEFAULT_SAMPLE_EXPERIENCES).toHaveLength(8);
    expect(DEFAULT_SAMPLE_EXPERIENCES[0].category).toBe("PHOTOGRAPHER");
    expect(DEFAULT_SAMPLE_EXPERIENCES[0].title).toBe("Neighbourhood photowalk");
    expect(DEFAULT_SAMPLE_EXPERIENCES[1].category).toBe("PRIVATE CHEF");
    expect(DEFAULT_SAMPLE_EXPERIENCES[7].category).toBe("FITNESS COACH");
  });

  it("maps valid API items into sample experiences", () => {
    const apiItems = [
      {
        id: "exp-1",
        title: "Lekki Art Walk",
        city: "Lagos",
        price_from: 15000,
        cover_image_url: "https://example.com/art.jpg",
      },
    ];

    const result = mapApiExperiences(apiItems);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("exp-1");
    expect(result[0].title).toBe("Lekki Art Walk");
    expect(result[0].category).toBe("LAGOS");
    expect(result[0].priceFormatted).toBe("₦15,000");
    expect(result[0].imageUrl).toBe("https://example.com/art.jpg");
  });

  it("shows only real listings, never padded with sample cards", () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ id: `exp-${i}`, title: `Real ${i}` }));
    expect(mapApiExperiences(items.slice(0, 3)).map((e) => e.id)).toEqual(["exp-0", "exp-1", "exp-2"]);
    expect(mapApiExperiences(items)).toHaveLength(8);
  });

  it("returns nothing on an empty or undefined API list", () => {
    expect(mapApiExperiences([])).toEqual([]);
    expect(mapApiExperiences(undefined)).toEqual([]);
  });
});
