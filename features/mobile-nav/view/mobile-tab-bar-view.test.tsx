import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { MobileTab } from "../view-model/use-mobile-tab-bar-view-model";
import { MobileTabBarView } from "./mobile-tab-bar-view";

const tabs: MobileTab[] = [
  { id: "home", label: "Home", href: "/", icon: "/icons/nav/home.png", active: true },
  { id: "experiences", label: "Experiences", href: "/experiences", icon: "/icons/nav/experiences.png", active: false },
  { id: "events", label: "Events", href: "/events", icon: "/icons/nav/events.png", active: false },
  { id: "wishlists", label: "My wishlists", href: "/wishlists", icon: "/icons/nav/wishlist.png", active: false },
];

describe("MobileTabBarView", () => {
  it("links each section and marks the current one", () => {
    renderWithProviders(<MobileTabBarView visible hidden={false} tabs={tabs} />);

    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Events" })).toHaveAttribute("href", "/events");
    expect(screen.getByRole("link", { name: "My wishlists" })).toHaveAttribute("href", "/wishlists");
    expect(screen.getByRole("link", { name: "Experiences" })).not.toHaveAttribute("aria-current");
  });

  it("slides away while you scroll down, out of reach of keyboard and screen readers", () => {
    const { container, rerender } = renderWithProviders(<MobileTabBarView visible hidden tabs={tabs} />);
    const bar = container.querySelector("nav")!;
    expect(bar).toHaveClass("translate-y-full");
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar).toHaveAttribute("inert");
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();

    rerender(<MobileTabBarView visible hidden={false} tabs={tabs} />);
    expect(bar).not.toHaveClass("translate-y-full");
    expect(bar).not.toHaveAttribute("inert");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });

  it("shows each section's full-frame illustration at a flat 32px, uncropped", () => {
    const { container } = renderWithProviders(<MobileTabBarView visible hidden={false} tabs={tabs} />);
    const images = container.querySelectorAll("nav img");
    expect(images).toHaveLength(4);
    images.forEach((img) => {
      expect(img).toHaveAttribute("width", "32");
      expect(img).toHaveClass("size-8");
      expect(img).not.toHaveClass("-left-1.5");
      expect(img.parentElement).not.toHaveClass("overflow-hidden");
    });
  });

  it("renders nothing where it's hidden", () => {
    const { container } = renderWithProviders(<MobileTabBarView visible={false} hidden={false} tabs={tabs} />);
    expect(container).toBeEmptyDOMElement();
  });
});
