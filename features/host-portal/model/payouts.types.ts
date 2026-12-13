export type PayoutProvider = "paystack" | "stripe" | null;

export type PayoutAccountStatus = {
  /** The account as a whole; Paystack wins when both exist. Read `paystack` and `stripe` for each one. */
  connected: boolean;
  provider: PayoutProvider;
  onboarding_completed: boolean;
  /** Sent by itin since #152; older servers leave them out. */
  paystack?: { connected: boolean };
  stripe?: { connected: boolean; onboarding_completed: boolean };
};

/** Each payout provider on its own: Naira through Paystack, other currencies through Stripe. */
export type PayoutProviders = {
  paystack: { connected: boolean };
  stripe: { connected: boolean; ready: boolean };
};

export type PaystackBank = { name: string; code: string };

export type PaystackBanksResponse = {
  country: string;
  currency: string;
  banks: PaystackBank[];
};

export type ResolvedBankAccount = {
  account_number: string;
  account_name: string;
  bank_id: number;
};

export type PaystackRecipientInput = {
  name: string;
  account_number: string;
  bank_code: string;
  currency: "NGN";
  target_id: string;
  account_type: "guide";
};

export type PaystackRecipientResponse = { status: string; recipient_code: string };

export type StripeOnboardingResponse = { account_url: string };
