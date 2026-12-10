import { useEffect, useRef } from "react";

import { apiErrorMessage } from "@/lib/api-error";
import { useSession } from "@/lib/auth/session-store";

import { payoutProviders, STRIPE_CHECKS, usePayoutAccount, usePayoutAccountLoads } from "../model/payouts-data";
import { useStripeSetup } from "./use-stripe-setup";

/** Which address Stripe sent the host to: `return` after they finish its
 * form, `refresh` when the link they used had expired or was already used. */
export type StripeLanding = "return" | "refresh";

export type HostPayoutOnboardingViewModel = {
  status: "loading" | "error" | "ready" | "pending" | "incomplete" | "opening";
  message: string;
  error: string | null;
  onRefresh: () => void;
  /** Go back into Stripe's form with a fresh link. */
  onContinue: () => void;
  continueLabel: string;
  continuing: boolean;
};

const MESSAGES: Record<Exclude<HostPayoutOnboardingViewModel["status"], "loading" | "error">, string> = {
  ready: "Your Stripe account is ready to receive payouts in other currencies.",
  pending: "Stripe has your details. We're waiting for Stripe to confirm them, which usually takes less than a minute.",
  incomplete: "Stripe still needs some details before it can send you payouts. Continue where you left off.",
  opening: "That Stripe link has expired, so we're opening a new one…",
};

export function useHostPayoutOnboardingViewModel(landing: StripeLanding = "return"): HostPayoutOnboardingViewModel {
  const { hydrated } = useSession();
  const account = usePayoutAccount(true, landing === "return");
  // Read so this re-renders on every check, even when nothing changed.
  void account.dataUpdatedAt;
  const loads = usePayoutAccountLoads();
  const setup = useStripeSetup();

  const stripe = account.data ? payoutProviders(account.data).stripe : null;
  const unfinished = !!stripe?.connected && !stripe.ready;

  // On the refresh address the old link is dead: open a new one straight away, once.
  const autoStarted = useRef(false);
  const autoStart = landing === "refresh" && hydrated && unfinished;
  useEffect(() => {
    if (!autoStart || autoStarted.current) return;
    autoStarted.current = true;
    setup.start();
  }, [autoStart, setup]);

  const status: HostPayoutOnboardingViewModel["status"] = account.isPending
    ? "loading"
    : account.isError
      ? "error"
      : stripe?.ready
        ? "ready"
        : landing === "refresh" && unfinished && !setup.failed
          ? "opening"
          : landing === "return" && unfinished && loads < STRIPE_CHECKS
            ? "pending"
            : "incomplete";

  return {
    status,
    message: status === "loading" || status === "error" ? "" : MESSAGES[status],
    error: account.isError ? apiErrorMessage(account.error, "We couldn't check your payout status.") : null,
    onRefresh: () => void account.refetch(),
    onContinue: setup.start,
    continueLabel: stripe?.connected ? "Continue Stripe setup" : "Set up Stripe",
    continuing: setup.starting,
  };
}
