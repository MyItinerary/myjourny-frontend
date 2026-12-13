import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useStripeSetup } from "./use-stripe-setup";

const create = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
vi.mock("../model/payouts-data", async (importOriginal) => ({
  isStripeUrl: (await importOriginal<typeof import("../model/payouts-data")>()).isStripeUrl,
  useCreateStripeOnboarding: () => create,
}));
const session = vi.hoisted(() => ({ user: { id: "guide-1" } as { id: string } | null }));
vi.mock("@/lib/auth/session-store", () => ({ useSession: () => session }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

type Options = { onSuccess: (value: { account_url: string }) => void; onError: (error: unknown) => void };

beforeEach(() => {
  create.mutate.mockReset();
  create.isPending = false;
  session.user = { id: "guide-1" };
  toast.error.mockReset();
});

describe("useStripeSetup", () => {
  it("asks itin for a link for the signed-in guide", () => {
    const { result } = renderHook(() => useStripeSetup());
    act(() => result.current.start());
    expect(create.mutate).toHaveBeenCalledWith("guide-1", expect.any(Object));
  });

  it("doesn't follow a link that isn't Stripe's, and says so", () => {
    const before = window.location.href;
    create.mutate.mockImplementationOnce((_id: string, options: Options) => options.onSuccess({ account_url: "javascript:alert(1)" }));
    const { result } = renderHook(() => useStripeSetup());
    act(() => result.current.start());
    expect(toast.error).toHaveBeenCalledWith("We couldn't start Stripe onboarding. Please try again.");
    expect(window.location.href).toBe(before);
    expect(result.current).toMatchObject({ starting: false, failed: true });
  });

  it("reports itin's error", () => {
    create.mutate.mockImplementationOnce((_id: string, options: Options) => options.onError({ response: { data: { detail: "Stripe is down" } } }));
    const { result } = renderHook(() => useStripeSetup());
    act(() => result.current.start());
    expect(toast.error).toHaveBeenCalledWith("Stripe is down");
    expect(result.current.failed).toBe(true);
  });

  it("asks a signed-out host to sign in again", () => {
    session.user = null;
    const { result } = renderHook(() => useStripeSetup());
    act(() => result.current.start());
    expect(create.mutate).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Sign in again before connecting a payout account.");
  });

  it("counts as starting while the link is requested", () => {
    create.isPending = true;
    expect(renderHook(() => useStripeSetup()).result.current.starting).toBe(true);
  });
});
