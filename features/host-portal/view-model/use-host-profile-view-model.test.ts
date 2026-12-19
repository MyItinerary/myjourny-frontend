import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostProfileViewModel } from "./use-host-profile-view-model";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  query: "",
  user: { id: "guide-1", fullName: "Tunde Bakare", email: "tunde.bakare@gmail.com" } as { id: string; fullName: string | null; email: string | null } | null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock("@/lib/auth/session-store", () => ({
  useSession: () => ({ user: nav.user }),
  getTokens: () => ({ accessToken: null, refreshToken: null }),
}));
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
const access = vi.hoisted(() => ({ current: "approved" as string }));
vi.mock("../model/host-access", () => ({ useHostAccess: () => access.current }));
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const guide = {
  id: "guide-1",
  display_name: "Tunde Ade",
  headline: "Lagos local guide",
  about: "I know the city well.",
  city: "Lagos",
  languages: ["English", "Yoruba"],
  specialities: ["Food", "History"],
};
const preferences = {
  pre_trip_reminder: { email: true, push: true, in_app: true },
  safety_alert: { email: true, push: true, in_app: true },
  itinerary_update: { email: true, push: true, in_app: true },
  booking_confirmations: { email: true, push: true, in_app: true },
  cancellations_refunds: { email: true, push: true, in_app: true },
  payment_status: { email: true, push: false, in_app: true },
  host_messages: { email: true, push: true, in_app: true },
  review_requests: { email: false, push: true, in_app: true },
  weekly_drop: { email: false, push: false, in_app: false },
  product_news: { email: false, push: false, in_app: false },
};
const submitted = {
  id: 8,
  guide_id: "guide-1",
  status: "pending",
  id_document_type: "passport",
  id_document_number: "B98765432",
  id_document_url: null,
  submitted_at: "2026-11-30T23:30:00",
  reviewed_at: null,
  notes: null,
};

let guideReads = 0;
let preferenceReads = 0;
beforeEach(() => {
  nav.query = "";
  access.current = "approved";
  nav.user = { id: "guide-1", fullName: "Tunde Bakare", email: "tunde.bakare@gmail.com" };
  nav.push.mockReset();
  payoutMocks.account = { connected: false, provider: null, onboarding_completed: false };
  payoutMocks.resolve.mockClear();
  payoutMocks.save.mockClear();
  payoutMocks.stripe.mockClear();
  payoutMocks.refetch.mockClear();
  payoutMocks.refetchBanks.mockClear();
  toast.info.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
  guideReads = 0;
  preferenceReads = 0;
  server.use(
    http.get(apiUrl("/guide/me"), () => {
      guideReads += 1;
      return HttpResponse.json(guide);
    }),
    http.put(apiUrl("/guide/me"), () => HttpResponse.json(guide)),
    http.get(apiUrl("/guide/verification"), () => HttpResponse.json({ detail: "No verification details found" }, { status: 404 })),
    http.post(apiUrl("/guide/verification"), () => HttpResponse.json(submitted)),
    http.get(apiUrl("/notifications/preferences"), () => {
      preferenceReads += 1;
      return HttpResponse.json(preferences);
    }),
    http.put(apiUrl("/notifications/preferences"), () => HttpResponse.json(preferences)),
  );
});

const render = () => renderHookWithProviders(() => useHostProfileViewModel()).result;

describe("the design preview (?preview=full)", () => {
  beforeEach(() => {
    nav.query = "preview=full";
  });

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
    expect(current.profileForm).toBeNull();
  });

  it("asks itin for no profile, verification or notification settings, even for a signed-in host", async () => {
    const result = render();
    act(() => result.current.onPane("notify"));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(guideReads).toBe(0);
    expect(preferenceReads).toBe(0);
  });

  it("switches pane, and shows what each one has", () => {
    const result = render();

    act(() => result.current.onPane("public"));
    expect(result.current.title).toBe("Your public profile");
    expect(result.current.preview?.name).toBe("Tunde Bakare");
    expect(result.current.rows).toHaveLength(6);

    act(() => result.current.onPane("verify"));
    expect(result.current.rows[0].chip).toEqual({ text: "Verified", kind: "Live" });
    expect(result.current.verification).toBeNull();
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

describe("Stripe onboarding", () => {
  it("shows an unfinished Stripe account even when a Naira account is connected", () => {
    nav.query = "pane=payouts";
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

describe("a signed-in host", () => {
  it("shows the account's own details beside the profile editor, with no buttons that do nothing", async () => {
    const result = render();

    expect(result.current.rows.map((row) => [row.label, row.action])).toEqual([["Legal name", ""], ["Email address", ""]]);
    expect(result.current.rows[0].value).toBe("Tunde Bakare");
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));
    expect(result.current.profileForm?.fields.map((field) => field.key)).toEqual(["display_name", "city"]);
  });

  it.each([
    ["approved", "Live"],
    ["pending", "In review"],
    ["rejected", "Not approved"],
  ])("says where an %s host stands", (status, chip) => {
    access.current = status;
    expect(render().current.header.chip).toBe(chip);
  });

  it("shows the phone number given in the application", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json({ ...submitted, phone_number: "+2348012345678" })));
    const result = render();

    await waitFor(() => expect(result.current.rows.find((row) => row.label === "Phone number")?.value).toBe("+2348012345678"));
  });

  it("has no Tax and documents pane yet, even from the address", () => {
    nav.query = "pane=tax";
    const result = render();

    expect(result.current.pane).toBe("personal");
    expect(result.current.nav.map((n) => n.key)).not.toContain("tax");
  });

  it("sends closing the account to account settings", () => {
    const result = render();
    act(() => result.current.onPane("security"));
    act(() => result.current.danger!.onStart());

    expect(nav.push).toHaveBeenCalledWith("/profile?tab=security");
    expect(toast.info).not.toHaveBeenCalled();
  });

  it("still asks for an ID from an applicant who hasn't sent one", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json({ ...submitted, id_document_type: null, id_document_number: null })));
    const result = render();

    await waitFor(() => expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBe("1 left"));
  });

  it("sends an uploaded ID document in place of a number", async () => {
    let body: unknown;
    server.use(
      http.post(apiUrl("/guide/verification/document/upload"), () => HttpResponse.json({ id_document_url: "https://files.example.com/id.pdf" }, { status: 201 })),
      http.post(apiUrl("/guide/verification"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(submitted);
      }),
    );
    const result = render();
    act(() => result.current.onPane("verify"));
    await waitFor(() => expect(result.current.verification?.loading).toBe(false));

    act(() => result.current.verification!.onDocumentTypeChange("passport"));
    expect(result.current.verification!.canSubmit).toBe(false);
    act(() => result.current.verification!.onDocumentFile(new File(["id"], "id.pdf", { type: "application/pdf" })));
    await waitFor(() => expect(result.current.verification?.documentFile).toBe("id.pdf"));
    act(() => result.current.verification!.onSubmit());

    await waitFor(() => expect(body).toEqual({ id_document_type: "passport", id_document_url: "https://files.example.com/id.pdf" }));
  });

  it("refuses a file over 10 MB, and says why an upload failed", async () => {
    server.use(http.post(apiUrl("/guide/verification/document/upload"), () => HttpResponse.json({ detail: "Uploads are not configured" }, { status: 503 })));
    const result = render();
    act(() => result.current.onPane("verify"));
    await waitFor(() => expect(result.current.verification?.loading).toBe(false));

    const huge = new File(["id"], "id.pdf", { type: "application/pdf" });
    Object.defineProperty(huge, "size", { value: 11 * 1024 * 1024 });
    act(() => result.current.verification!.onDocumentFile(huge));
    expect(result.current.verification!.formError).toBe("Choose a file of 10 MB or less.");

    act(() => result.current.verification!.onDocumentFile(new File(["id"], "id.pdf", { type: "application/pdf" })));
    await waitFor(() => expect(result.current.verification?.formError).toBe("Uploads are not configured"));
  });

  it("keeps the editor loading, so Save does nothing, until itin sends the profile", () => {
    const result = render();
    expect(result.current.profileForm?.loading).toBe(true);
    act(() => result.current.profileForm!.onSave());
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("loads public fields into the editor and guest preview, beside the rows it doesn't edit", async () => {
    const result = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));

    act(() => result.current.onPane("public"));

    expect(result.current.profileForm?.fields.map((field) => field.key)).toEqual(["headline", "about", "languages", "specialities"]);
    expect(result.current.profileForm?.fields[2].value).toBe("English, Yoruba");
    expect(result.current.rows).toEqual([]);
    expect(result.current.preview).toMatchObject({ name: "Tunde Ade", line: "Lagos local guide · Lagos", bio: "I know the city well." });
  });

  it("saves personal fields to the shared guide profile endpoint", async () => {
    let body: unknown;
    server.use(http.put(apiUrl("/guide/me"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ ...guide, display_name: "Tunde A.", city: "Ibadan" });
    }));
    const result = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));

    act(() => result.current.profileForm!.onChange("display_name", "Tunde A."));
    act(() => result.current.profileForm!.onChange("city", "Ibadan"));
    act(() => result.current.profileForm!.onSave());

    await waitFor(() => expect(body).toEqual({ display_name: "Tunde A.", city: "Ibadan" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Profile saved."));
    expect(result.current.profileForm?.fields[0].value).toBe("Tunde A.");
  });

  it("saving one pane keeps unsaved edits on the other", async () => {
    const result = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));
    act(() => result.current.onPane("public"));
    act(() => result.current.profileForm!.onChange("headline", "Island photographer"));
    act(() => result.current.onPane("personal"));
    act(() => result.current.profileForm!.onChange("city", "Ibadan"));
    act(() => result.current.profileForm!.onSave());
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Profile saved."));

    act(() => result.current.onPane("public"));
    expect(result.current.profileForm?.fields[0].value).toBe("Island photographer");
  });

  it("saves public profile lists using the backend's specialities spelling", async () => {
    let body: unknown;
    server.use(http.put(apiUrl("/guide/me"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ ...guide, ...(body as object) });
    }));
    const result = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));
    act(() => result.current.onPane("public"));
    act(() => result.current.profileForm!.onChange("languages", "English, French"));
    act(() => result.current.profileForm!.onChange("specialities", "Food, History"));
    act(() => result.current.profileForm!.onSave());

    await waitFor(() => expect(body).toEqual({
      headline: "Lagos local guide",
      about: "I know the city well.",
      languages: ["English", "French"],
      specialities: ["Food", "History"],
    }));
  });

  it("shows 1 left to verify once itin says nothing has been sent", async () => {
    const result = render();
    await waitFor(() => expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBe("1 left"));
  });

  it("shows no verification badge while the check is loading or failed", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json({ detail: "Down" }, { status: 500 })));
    const result = render();
    expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBeNull();
    act(() => result.current.onPane("verify"));
    await waitFor(() => expect(result.current.verification?.error).toBe("Down"));
    expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBeNull();
  });

  it("shows an unsubmitted verification pane and submits the document details", async () => {
    let body: unknown;
    server.use(http.post(apiUrl("/guide/verification"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(submitted);
    }));
    const result = render();
    act(() => result.current.onPane("verify"));
    await waitFor(() => expect(result.current.verification?.loading).toBe(false));
    expect(result.current.verification?.status).toBeNull();
    expect(result.current.rows).toEqual([]);

    act(() => result.current.verification!.onDocumentTypeChange("passport"));
    act(() => result.current.verification!.onDocumentNumberChange("B98765432"));
    act(() => result.current.verification!.onSubmit());

    await waitFor(() => expect(body).toEqual({ id_document_type: "passport", id_document_number: "B98765432" }));
    await waitFor(() => expect(result.current.verification?.status).toBe("pending"));
    expect(toast.success).toHaveBeenCalledWith("Verification details submitted.");
    expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBeNull();
  });

  it("reads the submitted time as UTC", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json(submitted)));
    const result = render();
    act(() => result.current.onPane("verify"));
    await waitFor(() => expect(result.current.verification?.submittedOn).not.toBeNull());
    const expected = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date("2026-11-30T23:30:00Z"));
    expect(result.current.verification?.submittedOn).toBe(expected);
  });

  it("exposes reviewer feedback from the verification response", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json({
      ...submitted, id: 7, status: "rejected", notes: "Please upload a clearer image.",
    })));
    const result = render();
    act(() => result.current.onPane("verify"));

    await waitFor(() => expect(result.current.verification?.notes).toBe("Please upload a clearer image."));
    expect(result.current.verification?.status).toBe("rejected");
    expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBe("1 left");
  });

  it("loads notification settings only once the Notifications pane opens", async () => {
    const result = render();
    await waitFor(() => expect(result.current.profileForm?.loading).toBe(false));
    expect(preferenceReads).toBe(0);
    act(() => result.current.onPane("notify"));
    await waitFor(() => expect(preferenceReads).toBe(1));
  });

  it("loads backend notification rows and persists a single changed channel", async () => {
    let body: unknown;
    server.use(http.put(apiUrl("/notifications/preferences"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(preferences);
    }));
    const result = render();
    act(() => result.current.onPane("notify"));
    await waitFor(() => expect(result.current.notifications?.rows).toHaveLength(10));

    expect(result.current.rows).toEqual([]);
    expect(result.current.notifications?.channels).toEqual(["Email", "Push", "In-app"]);
    expect(result.current.notifications?.rows[3].cells.every((cell) => cell.locked)).toBe(true);
    act(() => result.current.notifications!.onToggle(3, 0));
    expect(body).toBeUndefined();
    act(() => result.current.notifications!.onToggle(0, 1));

    await waitFor(() => expect(body).toEqual({ pre_trip_reminder: { push: false } }));
  });

  it("reuses the account password dialog from the security pane", () => {
    const result = render();
    act(() => result.current.onPane("security"));
    const passwordRow = result.current.rows.find((row) => row.label === "Password")!;

    act(() => result.current.onRowAction(passwordRow));

    expect(result.current.passwordDialog.open).toBe(true);
  });

  it("links Next payout to earnings", () => {
    const result = render();
    act(() => result.current.onPane("payouts"));
    act(() => result.current.onRowAction({ label: "Next payout", value: "Next", action: "See earnings", link: "earnings" }));
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/earnings");
  });

  it("without a session, shows the setup steps still to do and asks itin for nothing", async () => {
    nav.user = null;
    const result = render();
    expect(result.current.nav.find((n) => n.key === "verify")!.badge).toBe("3 left");
    expect(result.current.profileForm).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(guideReads).toBe(0);
  });

  it("says nothing stands in the way of closing the account", () => {
    const result = render();
    act(() => result.current.onPane("security"));
    expect(result.current.danger!.text).toContain("no bookings still to come");
  });
});
