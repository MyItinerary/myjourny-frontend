import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { CategoryPillsView } from "./category-pills-view";

const categories = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `cat-${i + 1}`, label: `Category ${i + 1}` }));

describe("CategoryPillsView", () => {
  it("links each pill under the given base", () => {
    renderWithProviders(<CategoryPillsView categories={categories(3)} hrefBase="/events/categories" />);

    expect(screen.getByRole("heading", { name: "Discover by categories" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Category 2" })).toHaveAttribute("href", "/events/categories/cat-2");
    expect(screen.queryByRole("button", { name: "See more" })).not.toBeInTheDocument();
  });

  it("shows seven pills, and the rest on 'See more'", async () => {
    const { user } = renderWithProviders(<CategoryPillsView categories={categories(10)} hrefBase="/categories" />);

    expect(screen.getAllByRole("link")).toHaveLength(7);
    await user.click(screen.getByRole("button", { name: "See more" }));
    expect(screen.getAllByRole("link")).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "See less" }));
    expect(screen.getAllByRole("link")).toHaveLength(7);
  });

  it("shows as many pills as asked for before 'See more'", () => {
    renderWithProviders(<CategoryPillsView categories={categories(12)} hrefBase="/c" visibleCount={9} />);
    expect(screen.getAllByRole("link")).toHaveLength(9);
  });

  it("shows a category's icon beside its name, and none when it has no icon", () => {
    const { container } = renderWithProviders(
      <CategoryPillsView
        categories={[
          { id: "a", label: "A", iconSrc: "/images/discovery/categories/street-food-markets.png" },
          { id: "b", label: "B" },
        ]}
        hrefBase="/c"
      />,
    );
    const icons = container.querySelectorAll("a img");
    expect(icons).toHaveLength(1);
    expect(icons[0].getAttribute("src")).toContain(encodeURIComponent("/images/discovery/categories/street-food-markets.png"));
    expect(icons[0]).toHaveAttribute("width", "32");
    // Height-led sizing, so the 3:2 Local hangout spots art isn't squashed.
    expect(icons[0]).toHaveClass("h-6", "w-auto", "lg:h-8");
  });

  it("uses the design's chevron for See more, turned over for See less", async () => {
    const { user, container } = renderWithProviders(<CategoryPillsView categories={categories(12)} hrefBase="/c" visibleCount={9} />);
    const chevron = () => container.querySelector('button img[src="/images/discovery/categories/chevron-down.svg"]')!;
    expect(chevron()).not.toHaveClass("rotate-180");
    await user.click(screen.getByRole("button", { name: "See more" }));
    expect(chevron()).toHaveClass("rotate-180");
  });

  it("renders nothing without categories", () => {
    renderWithProviders(<CategoryPillsView categories={[]} hrefBase="/categories" />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });
});
