import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { HOME_SECTION_IDS } from "../model/home-sections.types";

import { HomeWhyBookView } from "./home-why-book-view";

describe("HomeWhyBookView", () => {
  it("gives three reasons to book", () => {
    renderWithProviders(<HomeWhyBookView />);

    expect(screen.getByRole("heading", { name: "Why book with us?" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    for (const title of ["Curated, not just listed", "Verified guides", "Made for you"]) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }
  });

  it("shows each reason's illustration unframed at 95px", () => {
    const { container } = renderWithProviders(<HomeWhyBookView />);

    const art = [...container.querySelectorAll("li img")];
    expect(art.map((img) => decodeURIComponent(img.getAttribute("src") ?? ""))).toEqual([
      expect.stringContaining("/images/home/why-book-with-us/curated.png"),
      expect.stringContaining("/images/home/why-book-with-us/verified-hosts.png"),
      expect.stringContaining("/images/home/why-book-with-us/made-for-you.png"),
    ]);
    for (const img of art) {
      expect(img).toHaveClass("size-[95px]", "object-contain");
      expect(img.parentElement!.className).not.toMatch(/border|rounded/);
    }
  });

  it("can be found by the taste-quiz popup, which waits until it has been scrolled past", () => {
    renderWithProviders(<HomeWhyBookView />);

    expect(document.getElementById(HOME_SECTION_IDS.whyBook)).toContainElement(
      screen.getByRole("heading", { name: "Why book with us?" }),
    );
  });
});
