import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { CategoryIcon } from "./category-icons";

const src = (el: Element | null) => decodeURIComponent(el?.getAttribute("src") ?? "");

describe("CategoryIcon", () => {
  it("shows the category's illustration, including for subcategories found by name", () => {
    const { container, rerender } = renderWithProviders(<CategoryIcon slug="nature-outdoors" kind="experiences" />);
    expect(src(container.querySelector("img"))).toContain("/images/discovery/categories/nature-outdoors.png");

    rerender(<CategoryIcon slug="historic-neighborhoods" label="Historic neighborhoods" />);
    expect(src(container.querySelector("img"))).toContain("/images/discovery/categories/historic-neighborhoods-landmarks.png");
  });

  it("gives every event category the Events illustration", () => {
    const { container } = renderWithProviders(<CategoryIcon slug="comedy-theatre" kind="events" />);
    expect(src(container.querySelector("img"))).toContain("/icons/nav/events.png");
  });

  it("falls back to an outline icon where the design has no art", () => {
    const { container } = renderWithProviders(<CategoryIcon slug="water-activity" kind="experiences" />);
    expect(container.querySelector("img")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});
