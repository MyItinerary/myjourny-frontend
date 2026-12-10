import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useHostPayoutOnboardingViewModel } from "./use-host-payout-onboarding-view-model";

type Account = {
  connected: boolean;
  provider: string | null;
  onboarding_completed: boolean;
  paystack?: { connected: boolean };
  stripe?: { connected: boolean; onboarding_completed: boolean };
};

const query = vi.hoisted(() => ({
  data: undefined as Account | undefined,
  isPending: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
  loads: 1,
  awaitStripe: [] as boolean[],
}));
vi.mock("../model/payouts-data", async (importOriginal) => {
  const real = await importOriginal<typeof import("../model/payouts-data")>();
  return {
    payoutProviders: real.payoutProviders,
    STRIPE_CHECKS: real.STRIPE_CHECKS,
    usePayoutAccount: (_enabled: boolean, awaitStripe: boolean) => {
      query.awaitStripe.push(awaitStripe);
      return { ...query, dataUpdatedAt: 0 };
    },
    usePayoutAccountLoads: () => query.loads,
  };
});
const setup = vi.hoisted(() => ({ start: vi.fn(), starting: false, failed: false }));
vi.mock("./use-stripe-setup", () => ({ useStripeSetup: () => setup }));
const session = vi.hoisted(() => ({ hydrated: true }));
vi.mock("@/lib/auth/session-store", () => ({ useSession: () => session }));

beforeEach(() => {
  query.data = { connected: true, provider: "stripe", onboarding_completed: false };
  query.isPending = false;
  query.isError = false;
  query.error = null;
  query.refetch.mockReset();
  query.loads = 1;
  query.awaitStripe = [];
  setup.start.mockReset();
  setup.starting = false;
  setup.failed = false;
  session.hydrated = true;
});

describe("useHostPayoutOnboardingViewModel on the page Stripe returns to", () => {
  it("shows a pending state while Stripe is still confirming, and keeps checking", () => {
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current).toMatchObject({
      status: "pending",
      message: expect.stringContaining("waiting for Stripe to confirm"),
    });
    expect(query.awaitStripe.every(Boolean)).toBe(true);
  });

  it("marks the account ready when onboarding is complete", () => {
    query.data = { connected: true, provider: "stripe", onboarding_completed: true };
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current).toMatchObject({
      status: "ready",
      message: expect.stringContaining("ready to receive payouts"),
    });
  });

  it("doesn't call Stripe ready because a Naira account is connected", () => {
    query.data = {
      connected: true, provider: "paystack", onboarding_completed: true,
      paystack: { connected: true }, stripe: { connected: true, onboarding_completed: false },
    };
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current.status).toBe("pending");
  });

  it("stops waiting after about a minute and offers to continue Stripe setup", () => {
    query.loads = 20;
    const { result } = renderHook(() => useHostPayoutOnboardingViewModel("return"));
    expect(result.current).toMatchObject({ status: "incomplete", continueLabel: "Continue Stripe setup" });
    act(() => result.current.onContinue());
    expect(setup.start).toHaveBeenCalledTimes(1);
  });

  it("offers to set Stripe up when the host has no Stripe account", () => {
    query.data = { connected: false, provider: null, onboarding_completed: false };
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current).toMatchObject({
      status: "incomplete",
      continueLabel: "Set up Stripe",
    });
    expect(setup.start).not.toHaveBeenCalled();
  });

  it("reports loading and API errors", () => {
    query.isPending = true;
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current.status).toBe("loading");

    query.isPending = false;
    query.isError = true;
    query.error = { response: { data: { detail: "Unavailable" } } };
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current).toMatchObject({ status: "error", error: "Unavailable" });
  });

  it("refreshes the account status on request", () => {
    const result = renderHook(() => useHostPayoutOnboardingViewModel("return"));
    act(() => result.result.current.onRefresh());
    expect(query.refetch).toHaveBeenCalled();
  });

  it("shows that Stripe is opening while the new link loads", () => {
    query.loads = 20;
    setup.starting = true;
    expect(renderHook(() => useHostPayoutOnboardingViewModel("return")).result.current.continuing).toBe(true);
  });
});

describe("useHostPayoutOnboardingViewModel on Stripe's refresh address", () => {
  it("opens a new Stripe link straight away, only once", () => {
    const { result, rerender } = renderHook(() => useHostPayoutOnboardingViewModel("refresh"));
    expect(result.current.status).toBe("opening");
    rerender();
    rerender();
    expect(setup.start).toHaveBeenCalledTimes(1);
    expect(query.awaitStripe.some(Boolean)).toBe(false);
  });

  it("waits for the session before asking for a link", () => {
    session.hydrated = false;
    const { rerender } = renderHook(() => useHostPayoutOnboardingViewModel("refresh"));
    expect(setup.start).not.toHaveBeenCalled();
    session.hydrated = true;
    rerender();
    expect(setup.start).toHaveBeenCalledTimes(1);
  });

  it("offers the button again if the new link couldn't be made", () => {
    setup.failed = true;
    expect(renderHook(() => useHostPayoutOnboardingViewModel("refresh")).result.current.status).toBe("incomplete");
  });

  it("does nothing for a host whose Stripe account is already ready", () => {
    query.data = { connected: true, provider: "stripe", onboarding_completed: true };
    expect(renderHook(() => useHostPayoutOnboardingViewModel("refresh")).result.current.status).toBe("ready");
    expect(setup.start).not.toHaveBeenCalled();
  });
});
