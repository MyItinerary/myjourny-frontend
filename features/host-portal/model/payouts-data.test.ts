import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import {
  isStripeUrl,
  payoutProviders,
  STRIPE_CHECK_INTERVAL,
  STRIPE_CHECKS,
  stripeCheckInterval,
  useCreateStripeOnboarding,
  useHostPayoutHistory,
  usePaystackBanks,
  usePayoutAccount,
  usePayoutAccountLoads,
  useResolvePaystackAccount,
  useSavePaystackRecipient,
} from "./payouts-data";

describe("payout queries", () => {
  it("loads payout account status", async () => {
    const status = { connected: true, provider: "paystack", onboarding_completed: true };
    server.use(http.get(apiUrl("/guide/payout-account"), () => HttpResponse.json(status)));
    const { result } = renderHookWithProviders(() => usePayoutAccount());

    await waitFor(() => expect(result.current.data).toEqual(status));
  });

  it("loads payout history including ledger stage amounts", async () => {
    const history = [{
      id: "payout-1", booking_id: "booking-1", experience_title: "Art tour", created_at: "2026-11-28T18:12:00",
      currency: "NGN", amount: "3000.00", reference: "payout:booking-1:day1",
    }];
    server.use(http.get(apiUrl("/guide/payouts"), () => HttpResponse.json(history)));
    const { result } = renderHookWithProviders(() => useHostPayoutHistory());

    await waitFor(() => expect(result.current.data).toEqual(history));
  });

  it("requests Paystack banks for Nigeria in NGN", async () => {
    let requestUrl = "";
    server.use(http.get(apiUrl("/payment/paystack/banks"), ({ request }) => {
      requestUrl = request.url;
      return HttpResponse.json({ country: "nigeria", currency: "NGN", banks: [{ name: "Example Bank", code: "000" }] });
    }));
    const { result } = renderHookWithProviders(() => usePaystackBanks());

    await waitFor(() => expect(result.current.data).toEqual([{ name: "Example Bank", code: "000" }]));
    expect(new URL(requestUrl).searchParams.get("country")).toBe("nigeria");
    expect(new URL(requestUrl).searchParams.get("currency")).toBe("NGN");
  });

  it("resolves the selected bank and account number", async () => {
    let requestUrl = "";
    server.use(http.get(apiUrl("/payment/paystack/bank/resolve"), ({ request }) => {
      requestUrl = request.url;
      return HttpResponse.json({ account_number: "0123456789", account_name: "Ada Okafor", bank_id: 1 });
    }));
    const { result } = renderHookWithProviders(() => useResolvePaystackAccount());

    await act(() => result.current.mutateAsync({ accountNumber: "0123456789", bankCode: "000" }));
    expect(new URL(requestUrl).searchParams.get("account_number")).toBe("0123456789");
    expect(new URL(requestUrl).searchParams.get("bank_code")).toBe("000");
  });

  it("saves the verified recipient and invalidates account status", async () => {
    let body: unknown;
    let accountReads = 0;
    server.use(
      http.get(apiUrl("/guide/payout-account"), () => {
        accountReads += 1;
        return HttpResponse.json({ connected: true, provider: "paystack", onboarding_completed: true });
      }),
      http.post(apiUrl("/payment/paystack-recipient"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: "success", recipient_code: "RCP_123" });
      }),
    );
    const { result } = renderHookWithProviders(() => ({ account: usePayoutAccount(), save: useSavePaystackRecipient() }));
    await waitFor(() => expect(result.current.account.data?.connected).toBe(true));

    await act(() => result.current.save.mutateAsync({
      name: "Ada Okafor", account_number: "0123456789", bank_code: "000", currency: "NGN", target_id: "guide-1", account_type: "guide",
    }));
    await waitFor(() => expect(accountReads).toBeGreaterThan(1));
    expect(body).toEqual({
      name: "Ada Okafor", account_number: "0123456789", bank_code: "000", currency: "NGN", target_id: "guide-1", account_type: "guide",
    });
  });

  it("creates Stripe onboarding for the guide", async () => {
    let body: unknown;
    server.use(http.post(apiUrl("/payment/connect-account"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ account_url: "https://connect.stripe.com/onboarding" });
    }));
    const { result } = renderHookWithProviders(() => useCreateStripeOnboarding());

    await act(() => result.current.mutateAsync("guide-1"));
    expect(body).toEqual({ account_type: "guide", target_id: "guide-1" });
    await waitFor(() => expect(result.current.data?.account_url).toBe("https://connect.stripe.com/onboarding"));
  });
});

describe("payoutProviders", () => {
  it("reads each provider on its own when itin sends them", () => {
    expect(payoutProviders({
      connected: true, provider: "paystack", onboarding_completed: true,
      paystack: { connected: true }, stripe: { connected: true, onboarding_completed: false },
    })).toEqual({ paystack: { connected: true }, stripe: { connected: true, ready: false } });
  });

  it("falls back to the combined fields on older servers", () => {
    expect(payoutProviders({ connected: true, provider: "stripe", onboarding_completed: true }))
      .toEqual({ paystack: { connected: false }, stripe: { connected: true, ready: true } });
    expect(payoutProviders({ connected: true, provider: "paystack", onboarding_completed: true }))
      .toEqual({ paystack: { connected: true }, stripe: { connected: false, ready: false } });
    expect(payoutProviders({ connected: false, provider: null, onboarding_completed: false }))
      .toEqual({ paystack: { connected: false }, stripe: { connected: false, ready: false } });
  });

  it("never calls a Stripe account ready that isn't connected", () => {
    expect(payoutProviders({
      connected: false, provider: null, onboarding_completed: false,
      paystack: { connected: false }, stripe: { connected: false, onboarding_completed: true },
    }).stripe.ready).toBe(false);
  });
});

describe("stripeCheckInterval", () => {
  const unfinished = {
    connected: true, provider: "paystack" as const, onboarding_completed: true,
    paystack: { connected: true }, stripe: { connected: true, onboarding_completed: false },
  };

  it("keeps asking while an unfinished Stripe account waits, even behind a Paystack account", () => {
    expect(stripeCheckInterval(unfinished, 1)).toBe(STRIPE_CHECK_INTERVAL);
  });

  it("gives up after about a minute", () => {
    expect(STRIPE_CHECK_INTERVAL * STRIPE_CHECKS).toBeLessThanOrEqual(60_000);
    expect(stripeCheckInterval(unfinished, STRIPE_CHECKS - 1)).toBe(STRIPE_CHECK_INTERVAL);
    expect(stripeCheckInterval(unfinished, STRIPE_CHECKS)).toBe(false);
  });

  it("stops once Stripe is ready, and never asks without a Stripe account", () => {
    expect(stripeCheckInterval({ ...unfinished, stripe: { connected: true, onboarding_completed: true } }, 1)).toBe(false);
    expect(stripeCheckInterval({ ...unfinished, stripe: { connected: false, onboarding_completed: false } }, 1)).toBe(false);
    expect(stripeCheckInterval(undefined, 0)).toBe(false);
  });
});

describe("usePayoutAccount polling", () => {
  it("asks once, without polling, outside the Stripe return page", async () => {
    let reads = 0;
    server.use(http.get(apiUrl("/guide/payout-account"), () => {
      reads += 1;
      return HttpResponse.json({ connected: true, provider: "stripe", onboarding_completed: false, stripe: { connected: true, onboarding_completed: false } });
    }));
    const { result } = renderHookWithProviders(() => ({ account: usePayoutAccount(), loads: usePayoutAccountLoads() }));

    await waitFor(() => expect(result.current.account.data).toBeDefined());
    expect(result.current.loads).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reads).toBe(1);
  });
});

describe("isStripeUrl", () => {
  it("accepts only https links on stripe.com", () => {
    expect(isStripeUrl("https://connect.stripe.com/setup/e/acct_1")).toBe(true);
    expect(isStripeUrl("https://stripe.com/x")).toBe(true);
    expect(isStripeUrl("http://connect.stripe.com/x")).toBe(false);
    expect(isStripeUrl("https://stripe.com.evil.test/x")).toBe(false);
    expect(isStripeUrl("javascript:alert(1)")).toBe(false);
    expect(isStripeUrl("not a url")).toBe(false);
  });
});
