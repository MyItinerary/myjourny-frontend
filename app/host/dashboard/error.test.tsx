import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import HostDashboardError from "./error";

describe("the host dashboard error page", () => {
  it("says something went wrong and keeps a way home", () => {
    render(<HostDashboardError retry={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/host/dashboard");
  });

  it("asks Next to try the page again when Try again is clicked", async () => {
    // Next 16 hands an error page `retry` (it refreshes the page, then clears the error) as well as `reset`.
    const retry = vi.fn();
    render(<HostDashboardError retry={retry} />);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
