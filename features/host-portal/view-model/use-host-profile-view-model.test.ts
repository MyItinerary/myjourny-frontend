import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useHostProfileViewModel } from "./use-host-profile-view-model";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  query: "preview=full",
  user: { id: "guide-1", fullName: "Tunde Bakare", email: "tunde.bakare@gmail.com" } as { id: string; fullName: string | null; email: string | null } | null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock("@/lib/auth/session-store", () => ({ useSession: () => ({ user: nav.user }) }));
const payoutMocks = vi.hoisted(() => ({
  resolve: vi.fn((input: { accountNumber: string; bankCode: string }, options: { onSuccess: (value: { account_number: string; account_name: string }) => void }) =>
    options.onSuccess({ account_number: input.accountNumber, account_name: "Ada Okafor" })),
  save: vi.fn(),
  stripe: vi.fn(),
  refetch: vi.fn(),
  refetchBanks: vi.fn(),
  account: { connected: false, provider: null, onboarding_completed: false } as Record<string, unknown>,
}));
vi.mock("../model/payouts-data", async (importOriginal) => ({
  payoutProviders: (await importOriginal<typeof import("../model/payouts-data")>()).payoutProviders,
  isStripeUrl: (await importOriginal<typeof import("../model/payouts-data")>()).isStripeUrl,
  usePayoutAccount: () => ({ data: payoutMocks.account, isPending: false, isError: false, refetch: payoutMocks.refetch }),
  usePaystackBanks: () => ({ data: [{ name: "Example Bank", code: "000" }], isPending: false, isError: false, refetch: payoutMocks.refetchBanks }),
  useHostPayoutHistory: () => ({ data: [], isPending: false, isError: false }),
  useResolvePaystackAccount: () => ({ isPending: false, mutate: payoutMocks.resolve }),
  useSavePaystackRecipient: () => ({ isPending: false, mutate: payoutMocks.save }),
  useCreateStripeOnboarding: () => ({ isPending: false, mutate: payoutMocks.stripe }),
}));
const toast = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

beforeEach(() => {
  nav.query = "preview=full";
  nav.user = { id: "guide-1", fullName: "Tunde Bakare", email: "tunde.bakare@gmail.com" };
  nav.push.mockReset();
  payoutMocks.account = { connected: false, provider: null, onboarding_completed: false };
  payoutMocks.resolve.mockClear();
  payoutMocks.save.mockClear();
  payoutMocks.stripe.mockClear();
  payoutMocks.refetch.mockClear();
  payoutMocks.refetchBanks.mockClear();
  toast.info.mockReset();
  toast.error.mockReset();
});

const render = () => renderHook(() => useHostProfileViewModel()).result;

describe("a host who has finished setting up", () => {
  it("opens on personal information, live, with the seven panes and 1 left to verify", () => {
    const { current } = render();

    expect(current.header).toMatchObject({ title: "Your profile", chip: "Live" });
    expect(current.nav.map((n) => n.label)).toEqual([
      "Personal information", "Your public profile", "Verification", "Notifications", "Payouts", "Tax and documents", "Login and security",
    ]);
    expect(current.nav.filter((n) => n.badge).map((n) => [n.key, n.badge])).toEqual([["verify", "1 left"]]);
    expect(current.pane).toBe("personal");
    expect(current.nav[0].active).toBe(true);
    expect(current.title).toBe("Personal information");
    expect(current.rows).toHaveLength(6);
  });

  it("switches pane, and shows what each one has", () => {
    const result = render();

    act(() => result.current.onPane("public"));
    expect(result.current.title).toBe("Your public profile");
    expect(result.current.preview?.name).toBe("Tunde Bakare");
    expect(result.current.rows).toHaveLength(6);

    act(() => result.current.onPane("verify"));
    expect(result.current.rows[0].chip).toEqual({ text: "Verified", kind: "Live" });
    expect(result.current.preview).toBeNull();

    act(() => result.current.onPane("tax"));
    expect(result.current.tax?.documents).toHaveLength(4);
    expect(result.current.tax?.statements).toHaveLength(2);

    act(() => result.current.onPane("security"));
    expect(result.current.danger?.text).toContain("4 bookings still to come and 11 guests holding tickets");

    act(() => result.current.onPane("personal"));
    expect(result.current.tax).toBeNull();
    expect(result.current.danger).toBeNull();
  });

  it("opens the connected payout settings pane from the address", () => {
    nav.query = "preview=full&pane=payouts";
    const { current } = render();
    expect(current.pane).toBe("payouts");
    expect(current.rows).toEqual([]);
    expect(current.payouts?.account).toEqual({ paystackConnected: false, stripeConnected: false, stripeReady: false });
    expect(current.payouts?.banks).toEqual([{ name: "Example Bank", code: "000" }]);
    act(() => current.payouts!.onRetryBanks());
    expect(payoutMocks.refetchBanks).toHaveBeenCalled();
  });

  it("ignores a pane that doesn't exist", () => {
    nav.query = "preview=full&pane=nonsense";
    expect(render().current.pane).toBe("personal");
  });

  it("toggles notifications, except booking requests on WhatsApp", () => {
    const result = render();
    act(() => result.current.onPane("notify"));
    const cell = (r: number, c: number) => result.current.notifications!.rows[r].cells[c];
    expect(result.current.rows).toEqual([]);
    expect(result.current.notifications!.channels).toEqual(["WhatsApp", "SMS", "Email", "Push"]);
    expect(cell(0, 0)).toEqual({ on: true, locked: true });
    expect(cell(3, 0)).toEqual({ on: false, locked: false });

    act(() => result.current.notifications!.onToggle(0, 0));
    expect(cell(0, 0).on).toBe(true);

    act(() => result.current.notifications!.onToggle(3, 0));
    expect(cell(3, 0).on).toBe(true);
    act(() => result.current.notifications!.onToggle(3, 0));
    expect(cell(3, 0).on).toBe(false);
    expect(cell(3, 2).on).toBe(true);
  });

  it("verifies the Paystack account before saving it", () => {
    const result = render();
    act(() => result.current.onPane("payouts"));
    act(() => result.current.payouts!.onBankChange("000"));
    act(() => result.current.payouts!.onAccountNumberChange("0123456789"));
    act(() => result.current.payouts!.onVerify());
    expect(payoutMocks.resolve).toHaveBeenCalledWith({ accountNumber: "0123456789", bankCode: "000" }, expect.any(Object));
    expect(result.current.payouts!.resolvedName).toBe("Ada Okafor");
    act(() => result.current.payouts!.onSave());
    expect(payoutMocks.save).not.toHaveBeenCalled();
    act(() => result.current.payouts!.onConfirmNameChange(true));
    act(() => result.current.payouts!.onSave());
    expect(payoutMocks.save).toHaveBeenCalledWith({
      name: "Ada Okafor", account_number: "0123456789", bank_code: "000", currency: "NGN", target_id: "guide-1", account_type: "guide",
    }, expect.any(Object));
  });
});

describe("Stripe onboarding", () => {
  it("shows an unfinished Stripe account even when a Naira account is connected", () => {
    nav.query = "preview=full&pane=payouts";
    payoutMocks.account = {
      connected: true, provider: "paystack", onboarding_completed: true,
      paystack: { connected: true }, stripe: { connected: true, onboarding_completed: false },
    };
    expect(render().current.payouts?.account).toEqual({ paystackConnected: true, stripeConnected: true, stripeReady: false });
  });

  it("doesn't follow an onboarding link that isn't Stripe's", () => {
    const before = window.location.href;
    payoutMocks.stripe.mockImplementationOnce((_id: string, options: { onSuccess: (v: { account_url: string }) => void }) =>
      options.onSuccess({ account_url: "javascript:alert(1)" }));
    const result = render();
    act(() => result.current.onPane("payouts"));
    act(() => result.current.payouts!.onStripeSetup());
    expect(payoutMocks.stripe).toHaveBeenCalledWith("guide-1", expect.any(Object));
    expect(toast.error).toHaveBeenCalledWith("We couldn't start Stripe onboarding. Please try again.");
    expect(window.location.href).toBe(before);
  });
});

describe("row actions", () => {
  it("says edits and uploads aren't connected yet", () => {
    const result = render();
    expect(result.current.header.actions).toEqual([]);
    act(() => result.current.onRowAction(result.current.rows[0]));
    act(() => result.current.onPane("tax"));
    act(() => result.current.tax!.onAction());
    act(() => result.current.onPane("security"));
    act(() => result.current.danger!.onStart());
    expect(toast.info).toHaveBeenCalledTimes(3);
    expect(nav.push).not.toHaveBeenCalled();
  });
});

describe("a host who hasn't finished setting up", () => {
  beforeEach(() => {
    nav.query = "";
  });

  it("shows the account's own details, not live yet, with three verification steps left", () => {
    const { current } = render();

    expect(current.header.chip).toBe("Not live yet");
    expect(current.rows[0].value).toBe("Tunde Bakare");
    expect(current.nav.find((n) => n.key === "verify")!.badge).toBe("3 left");
  });

  it("says nothing stands in the way of closing the account", () => {
    const result = render();
    act(() => result.current.onPane("security"));
    expect(result.current.danger!.text).toContain("no bookings still to come");
  });
});
