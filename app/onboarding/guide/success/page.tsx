import { GuidePayoutOnboardingContent } from "../content";

/** Stripe's return address: the host has left Stripe's form. */
export default function GuidePayoutOnboardingSuccessPage() {
  return <GuidePayoutOnboardingContent landing="return" />;
}
