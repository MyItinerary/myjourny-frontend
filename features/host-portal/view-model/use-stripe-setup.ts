import { useState } from "react";
import { toast } from "sonner";

import { apiErrorMessage } from "@/lib/api-error";
import { useSession } from "@/lib/auth/session-store";

import { isStripeUrl, useCreateStripeOnboarding } from "../model/payouts-data";

const FAILED = "We couldn't start Stripe onboarding. Please try again.";

export type StripeSetup = {
  /** Ask itin for a fresh Stripe link and go there. Each link works once. */
  start: () => void;
  /** True from the request until the browser leaves for Stripe. */
  starting: boolean;
  /** The last try failed; the toast has said why. */
  failed: boolean;
};

export function useStripeSetup(): StripeSetup {
  const { user } = useSession();
  const create = useCreateStripeOnboarding();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = () => {
    if (!user?.id) {
      toast.error("Sign in again before connecting a payout account.");
      setFailed(true);
      return;
    }
    setFailed(false);
    create.mutate(user.id, {
      onSuccess: ({ account_url }) => {
        if (!isStripeUrl(account_url)) {
          toast.error(FAILED);
          setFailed(true);
          return;
        }
        setLeaving(true);
        window.location.href = account_url;
      },
      onError: (error) => {
        toast.error(apiErrorMessage(error, FAILED));
        setFailed(true);
      },
    });
  };

  return { start, starting: create.isPending || leaving, failed };
}
