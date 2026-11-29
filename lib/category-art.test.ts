import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { categoryArt, EVENT_ART, slugOf } from "./category-art";

const onDisk = (src: string) => existsSync(join(process.cwd(), "public", src));

describe("categoryArt", () => {
  it("finds the illustration by slug, by name, or by a known alias", () => {
    expect(categoryArt("local-food-drinks")).toBe("/images/discovery/categories/local-food-drinks.png");
    expect(categoryArt("cafes", "Cafés & coffee culture")).toBe("/images/discovery/categories/cafes-coffee-culture.png");
    expect(categoryArt("historic-neighborhoods")).toBe("/images/discovery/categories/historic-neighborhoods-landmarks.png");
  });

  it("has nothing for a category the design gives no art", () => {
    expect(categoryArt("water-activity", "Water activity")).toBeUndefined();
  });

  it("points only at files that exist", () => {
    for (const slug of ["street-life", "local-hangout-spots", "sports-watch-parties"]) {
      expect(onDisk(categoryArt(slug)!), slug).toBe(true);
    }
    expect(onDisk(EVENT_ART)).toBe(true);
  });
});

describe("slugOf", () => {
  it("strips accents and joins words with dashes", () => {
    expect(slugOf("Cafés & coffee culture")).toBe("cafes-coffee-culture");
  });
});
