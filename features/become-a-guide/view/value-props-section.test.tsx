import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ValuePropsSection } from "./value-props-section";

describe("ValuePropsSection", () => {
  it("renders 3 value proposition cards and headings", () => {
    render(<ValuePropsSection />);

    expect(screen.getByText(/Keep 85% of every booking\./i)).toBeInTheDocument();
    expect(screen.getByText("You keep 85%")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "One clear fee" })).toBeInTheDocument();
    expect(screen.getByText(/you only pay the bank transfer fee on your payout/)).toBeInTheDocument();

    expect(screen.getByText("Paid in 24h")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "24h payout" })).toBeInTheDocument();
    expect(screen.getByText("Terms apply.")).toHaveClass("text-[#F5032D]");

    expect(screen.getByText("No paid placement")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Nothing hidden" })).toBeInTheDocument();
  });

  it("puts each card's illustration in it, decorative", () => {
    const { container } = render(<ValuePropsSection />);

    const art = [...container.querySelectorAll("li img")];
    expect(art.map((img) => decodeURIComponent(img.getAttribute("src") ?? ""))).toEqual([
      expect.stringContaining("/images/become-a-guide/value-props/one-clear-fee.png"),
      expect.stringContaining("/images/become-a-guide/value-props/payout-24h.png"),
      expect.stringContaining("/images/become-a-guide/value-props/nothing-hidden.png"),
    ]);
    expect(art.every((img) => img.getAttribute("alt") === "")).toBe(true);
  });
});
