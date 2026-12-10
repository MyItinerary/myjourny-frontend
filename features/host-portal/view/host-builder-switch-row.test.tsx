import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { SwitchRow } from "./host-builder-switch-row";

describe("SwitchRow", () => {
  it("shows the title and hint, and says whether it is on", () => {
    renderWithProviders(<SwitchRow title="Pickup available" hint="You collect guests." on onToggle={vi.fn()} />);
    expect(screen.getByText("You collect guests.")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Pickup available" })).toHaveAttribute("aria-checked", "true");
  });

  it("asks to be toggled when clicked", async () => {
    const onToggle = vi.fn();
    renderWithProviders(<SwitchRow title="Pickup available" hint="You collect guests." on={false} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole("switch", { name: "Pickup available" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
