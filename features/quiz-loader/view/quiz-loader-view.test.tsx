import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { QuizLoaderView } from "./quiz-loader-view";

describe("QuizLoaderView", () => {
  it("tells screen readers it's working, with the heading and line from the design", () => {
    renderWithProviders(<QuizLoaderView />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("heading", { name: "Finding things you'll love" })).toBeInTheDocument();
    expect(screen.getByText("Hang tight while we do our thing.")).toBeInTheDocument();
  });

  it("stacks the four radio layers in order, decorative and hidden from screen readers", () => {
    const { container } = renderWithProviders(<QuizLoaderView />);

    const layers = [...container.querySelectorAll("img")];
    expect(layers.map((img) => img.getAttribute("src"))).toEqual([
      "/images/onboarding/loader/loader-box.webp",
      "/images/onboarding/loader/loader-heart.webp",
      "/images/onboarding/loader/loader-slider.webp",
      "/images/onboarding/loader/loader-knob.webp",
    ]);
    expect(layers.every((img) => img.getAttribute("alt") === "")).toBe(true);
    expect(layers[0].parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("takes its own words", () => {
    renderWithProviders(<QuizLoaderView title="Saving your picks" text="One moment." />);

    expect(screen.getByRole("heading", { name: "Saving your picks" })).toBeInTheDocument();
    expect(screen.getByText("One moment.")).toBeInTheDocument();
  });

  it("has no progress bar until given progress, then shows how far along it is", () => {
    const { rerender } = renderWithProviders(<QuizLoaderView />);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    rerender(<QuizLoaderView progress={42.4} />);
    const bar = screen.getByRole("progressbar", { name: "Loading" });
    expect(bar).toHaveAttribute("aria-valuenow", "42");
    expect(bar.firstElementChild).toHaveStyle({ width: "42.4%" });
  });
});
