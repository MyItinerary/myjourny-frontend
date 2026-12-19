import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { PayoutHistoryItem } from "./earnings.types";
import type {
  PaystackBanksResponse,
  PaystackRecipientInput,
  PaystackRecipientResponse,
  PayoutAccountStatus,
  PayoutProviders,
  ResolvedBankAccount,
  StripeOnboardingResponse,
} from "./payouts.types";

export const payoutAccountKey = ["guide", "payout-account"] as const;
export const payoutHistoryKey = ["guide", "payouts"] as const;
export const paystackBanksKey = ["payment", "paystack", "banks", "nigeria", "NGN"] as const;

/** How often, and how many times, the page Stripe sends a host back to asks
 * whether Stripe has confirmed them: about a minute in all. itin asks Stripe
 * itself on each request, so this only covers Stripe's own short delay. */
export const STRIPE_CHECK_INTERVAL = 3000;
export const STRIPE_CHECKS = 20;

/** Each provider's own status. Servers from before itin#152 only send the
 * combined fields, where Paystack hides Stripe when a host has both. */
export function payoutProviders(account: PayoutAccountStatus): PayoutProviders {
  const stripe = account.stripe ?? {
    connected: account.provider === "stripe" && account.connected,
    onboarding_completed: account.provider === "stripe" && account.onboarding_completed,
  };
  return {
    paystack: account.paystack ?? { connected: account.provider === "paystack" && account.connected },
    stripe: { connected: stripe.connected, ready: stripe.connected && stripe.onboarding_completed },
  };
}

/** When to ask again: only while Stripe hasn't confirmed an account the host
 * has started, and only for the first STRIPE_CHECKS loads. */
export function stripeCheckInterval(account: PayoutAccountStatus | undefined, loads: number): number | false {
  if (!account || loads >= STRIPE_CHECKS) return false;
  const { stripe } = payoutProviders(account);
  return stripe.connected && !stripe.ready ? STRIPE_CHECK_INTERVAL : false;
}

/** `awaitStripe`: keep asking, for about a minute, while Stripe hasn't
 * confirmed an account the host has just finished. Only the return page sets it. */
export function usePayoutAccount(enabled = true, awaitStripe = false) {
  return useQuery({
    queryKey: payoutAccountKey,
    queryFn: async () => (await apiClient.get<PayoutAccountStatus>("/guide/payout-account")).data,
    enabled,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (awaitStripe ? stripeCheckInterval(query.state.data, query.state.dataUpdateCount) : false),
  });
}

/** How many times the payout account has loaded, to tell when the return page has stopped waiting. */
export function usePayoutAccountLoads() {
  return useQueryClient().getQueryState(payoutAccountKey)?.dataUpdateCount ?? 0;
}

/** Only ever leave for Stripe's own onboarding pages. */
export function isStripeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "stripe.com" || url.hostname.endsWith(".stripe.com"));
  } catch {
    return false;
  }
}

export function useHostPayoutHistory(enabled = true) {
  return useQuery({
    queryKey: payoutHistoryKey,
    queryFn: async () => (await apiClient.get<PayoutHistoryItem[]>("/guide/payouts")).data,
    enabled,
  });
}

export function usePaystackBanks(enabled = true) {
  return useQuery({
    queryKey: paystackBanksKey,
    queryFn: async () =>
      (
        await apiClient.get<PaystackBanksResponse>("/payment/paystack/banks", {
          params: { country: "nigeria", currency: "NGN" },
        })
      ).data.banks,
    enabled,
    staleTime: 60 * 60_000,
  });
}

export function useResolvePaystackAccount() {
  return useMutation({
    mutationFn: async ({ accountNumber, bankCode }: { accountNumber: string; bankCode: string }) =>
      (
        await apiClient.get<ResolvedBankAccount>("/payment/paystack/bank/resolve", {
          params: { account_number: accountNumber, bank_code: bankCode },
        })
      ).data,
  });
}

export function useSavePaystackRecipient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: PaystackRecipientInput) =>
      (await apiClient.post<PaystackRecipientResponse>("/payment/paystack-recipient", input)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: payoutAccountKey });
    },
  });
}

export function useCreateStripeOnboarding() {
  return useMutation({
    mutationFn: async (targetId: string) =>
      (await apiClient.post<StripeOnboardingResponse>("/payment/connect-account", { account_type: "guide", target_id: targetId })).data,
  });
}
