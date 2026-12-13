import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostPayoutOnboardingViewModel } from "../view-model/use-host-payout-onboarding-view-model";
import { HostPayoutOnboardingView } from "./host-payout-onboarding-view";

const vm = (over: Partial<HostPayoutOnboardingViewModel> = {}): HostPayoutOnboardingViewModel => ({
  status: "pending",
  message: "Stripe has received your details. We are waiting for confirmation and will check again automatically.",
  error: null,
  onRefresh: vi.fn(),
  onContinue: vi.fn(),
  continueLabel: "Continue Stripe setup",
  continuing: false,
  ...over,
});

describe("HostPayoutOnboardingView", () => {
  it("shows the pending state and lets the host check again", async () => {
    const props = vm();
    const { user } = renderWithProviders(<HostPayoutOnboardingView vm={props} />);

    expect(screen.getByText("Stripe setup is being confirmed")).toBeInTheDocument();
    expect(screen.getByText(props.message)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Check status now" }));
    expect(props.onRefresh).toHaveBeenCalled();
  });

  it("lets a host who hasn't finished go back into Stripe", async () => {
    const props = vm({ status: "incomplete", message: "Stripe still needs some details." });
    const { user, rerender } = renderWithProviders(<HostPayoutOnboardingView vm={props} />);

    expect(screen.getByText("Stripe setup is incomplete")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue Stripe setup" }));
    expect(props.onContinue).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Check status now" }));
    expect(props.onRefresh).toHaveBeenCalled();

    rerender(<HostPayoutOnboardingView vm={vm({ status: "incomplete", continuing: true })} />);
    expect(screen.getByRole("button", { name: "Opening Stripe…" })).toBeDisabled();
  });

  it("says it's opening a new Stripe link, with nothing to click", () => {
    renderWithProviders(<HostPayoutOnboardingView vm={vm({ status: "opening", message: "Opening a new one…" })} />);
    expect(screen.getByRole("status")).toHaveTextContent("Opening a new one…");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("offers no setup button while Stripe is confirming or once it's ready", () => {
    const { rerender } = renderWithProviders(<HostPayoutOnboardingView vm={vm()} />);
    expect(screen.queryByRole("button", { name: "Continue Stripe setup" })).not.toBeInTheDocument();
    rerender(<HostPayoutOnboardingView vm={vm({ status: "ready", message: "Ready." })} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows ready, loading and error feedback", () => {
    const { rerender } = renderWithProviders(<HostPayoutOnboardingView vm={vm({ status: "ready", message: "Stripe is ready." })} />);
    expect(screen.getByText("Stripe payouts are ready")).toBeInTheDocument();

    rerender(<HostPayoutOnboardingView vm={vm({ status: "loading" })} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading your payout status");

    rerender(<HostPayoutOnboardingView vm={vm({ status: "error", error: "Unavailable" })} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Unavailable");
    expect(screen.getByRole("link", { name: "Return to payout settings" })).toHaveAttribute("href", "/host/dashboard/profile?pane=payouts");
  });
});
