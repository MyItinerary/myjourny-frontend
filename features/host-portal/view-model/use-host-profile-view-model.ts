import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { useChangePasswordViewModel, type ChangePasswordViewModel } from "@/features/change-password";
import { apiErrorMessage } from "@/lib/api-error";
import { useSession } from "@/lib/auth/session-store";
import {
  LOCKED_NOTIFICATION_TYPES,
  NOTIFICATION_TYPES,
  useNotificationPreferences,
  useUpdateNotificationPreferences,
  type NotificationChannel,
  type NotificationType,
} from "@/lib/queries/notification-preferences";

import { formatAmount, sessionDate } from "../model/earnings";
import { useHostAccess, type HostAccess } from "../model/host-access";
import { isSample } from "../model/listings-data";
import { payoutProviders, useHostPayoutHistory, usePaystackBanks, usePayoutAccount, useResolvePaystackAccount, useSavePaystackRecipient } from "../model/payouts-data";
import type { PaystackRecipientInput } from "../model/payouts.types";
import {
  closingCopy,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_NOTE,
  PANE_COPY,
  PROFILE_PANES,
} from "../model/profile-copy";
import { identitySent, useGuideProfile, useGuideVerification, useHostProfile, useSubmitGuideVerification, useUpdateGuideProfile, useUploadVerificationDocument } from "../model/profile-data";
import type { GuideProfile, GuideProfileUpdate, HostProfile, ProfilePaneKey, ProfileRow } from "../model/profile.types";
import { HOST_PORTAL_BASE } from "../model/nav";
import type { HostPageHeader } from "./use-host-home-view-model";
import { usePreviewMode } from "./use-preview-mode";
import { useStripeSetup } from "./use-stripe-setup";

export type ProfileNavItem = {
  key: ProfilePaneKey;
  label: string;
  icon: "person" | "card" | "shield" | "bell" | "globe" | "doc";
  active: boolean;
  /** "1 left" */
  badge: string | null;
};

type ProfileEditField = { key: keyof GuideProfileUpdate; label: string; value: string; multiline?: boolean };

export type HostProfileViewModel = {
  header: HostPageHeader;
  nav: ProfileNavItem[];
  onPane: (pane: ProfilePaneKey) => void;
  pane: ProfilePaneKey;
  title: string;
  subtitle: string;
  rows: ProfileRow[];
  onRowAction: (row: ProfileRow) => void;
  preview: HostProfile["preview"] | null;
  /** The fields itin lets a host change, on the Personal and Public panes. */
  profileForm: {
    loading: boolean;
    error: string | null;
    fields: ProfileEditField[];
    saving: boolean;
    onChange: (field: keyof GuideProfileUpdate, value: string) => void;
    onSave: () => void;
  } | null;
  verification: {
    loading: boolean;
    error: string | null;
    status: "pending" | "approved" | "rejected" | null;
    notes: string | null;
    /** "20 Nov 2026" */
    submittedOn: string | null;
    documentType: string;
    documentNumber: string;
    /** The name of the ID file just uploaded, ready to send. */
    documentFile: string | null;
    uploading: boolean;
    formError: string | null;
    saving: boolean;
    canSubmit: boolean;
    onDocumentTypeChange: (value: string) => void;
    onDocumentNumberChange: (value: string) => void;
    onDocumentFile: (file: File) => void;
    onSubmit: () => void;
  } | null;
  notifications: {
    channels: readonly string[];
    rows: { key: NotificationType; label: string; cells: { on: boolean; locked: boolean }[] }[];
    note: string;
    loading: boolean;
    error: string | null;
    saving: boolean;
    onToggle: (row: number, channel: number) => void;
  } | null;
  payouts: {
    /** Each provider on its own: a Naira account says nothing about Stripe. */
    account: { paystackConnected: boolean; stripeConnected: boolean; stripeReady: boolean } | null;
    accountLoading: boolean;
    accountError: string | null;
    banks: { name: string; code: string }[];
    banksLoading: boolean;
    banksError: string | null;
    bankCode: string;
    accountNumber: string;
    resolvedName: string | null;
    confirmedName: boolean;
    formError: string | null;
    verifying: boolean;
    saving: boolean;
    startingStripe: boolean;
    history: { id: string; date: string; experience: string; currency: string; amount: string }[];
    historyLoading: boolean;
    historyError: string | null;
    onBankChange: (code: string) => void;
    onAccountNumberChange: (accountNumber: string) => void;
    onConfirmNameChange: (confirmed: boolean) => void;
    onRetryBanks: () => void;
    onVerify: () => void;
    onSave: () => void;
    onStripeSetup: () => void;
    onRefreshAccount: () => void;
  } | null;
  tax: { statements: HostProfile["statements"]; documents: HostProfile["documents"]; onAction: () => void } | null;
  danger: { text: string; onStart: () => void } | null;
  passwordDialog: ChangePasswordViewModel;
};

const NOT_CONNECTED = "This will work once your profile is connected.";
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
/** Where an account is closed or deleted. */
const ACCOUNT_SECURITY = "/profile?tab=security";

const CHIPS: Partial<Record<HostAccess, string>> = { approved: "Live", pending: "In review", rejected: "Not approved" };

/** Whether a row's button does anything for a signed-in host. */
const rowWorks = (pane: ProfilePaneKey, row: ProfileRow) => !!row.link || (pane === "security" && row.label === "Password");

const isPane = (value: string | null): value is ProfilePaneKey => PROFILE_PANES.some((p) => p.key === value);

const NOTIFICATION_LABELS: Record<NotificationType, string> = {
  pre_trip_reminder: "Before a trip",
  safety_alert: "Safety alerts",
  itinerary_update: "Itinerary updates",
  booking_confirmations: "Booking confirmations",
  cancellations_refunds: "Cancellations and refunds",
  payment_status: "Payment status",
  host_messages: "Host messages",
  review_requests: "Review requests",
  weekly_drop: "Weekly drop",
  product_news: "Product news",
};
const API_CHANNELS: NotificationChannel[] = ["email", "push", "in_app"];

type DraftKey = "display_name" | "headline" | "about" | "city" | "languages" | "specialities";
/** Which fields each pane edits, so saving one pane leaves the other's unsaved edits alone. */
const PANE_FIELDS: Record<"personal" | "public", DraftKey[]> = {
  personal: ["display_name", "city"],
  public: ["headline", "about", "languages", "specialities"],
};
const FIELD_LABELS: Record<DraftKey, string> = {
  display_name: "Display name",
  city: "City",
  headline: "Headline",
  about: "About you",
  languages: "Languages",
  specialities: "Specialities",
};
/** Rows the editor already covers; the rest of each pane (legal name, phone,
 * email, photo…) still shows as rows beside it. */
const EDITED_ROWS: Record<"personal" | "public", string[]> = {
  personal: ["What guests call you", "City"],
  public: ["About you", "What you do", "Languages"],
};

const asListText = (value: string[] | null | undefined) => value?.join(", ") ?? "";
const parseList = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
const nullableText = (value: string) => value.trim() || null;
const savedValue = (profile: GuideProfile | undefined, key: DraftKey) =>
  key === "languages" || key === "specialities" ? asListText(profile?.[key]) : (profile?.[key] ?? "");

export function useHostProfileViewModel(): HostProfileViewModel {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useSession();
  const previewMode = usePreviewMode();
  const sample = isSample(previewMode);
  const profile = useHostProfile(previewMode, user);
  const live = !!user && !sample;

  const access = useHostAccess();
  // Tax and documents has nothing behind it yet, so only the design preview shows it.
  const panes = live ? PROFILE_PANES.filter((p) => p.key !== "tax") : PROFILE_PANES;
  const fromUrl = params.get("pane");
  const [pane, setPane] = useState<ProfilePaneKey>(isPane(fromUrl) && panes.some((p) => p.key === fromUrl) ? fromUrl : "personal");
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [resolved, setResolved] = useState<{ accountNumber: string; bankCode: string; name: string } | null>(null);
  const [confirmedName, setConfirmedName] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Partial<Record<DraftKey, string>>>({});
  const [verificationTypeOverride, setVerificationTypeOverride] = useState<string | null>(null);
  const [verificationNumber, setVerificationNumber] = useState("");
  const [verificationFile, setVerificationFile] = useState<{ name: string; url: string } | null>(null);
  const [verificationFormError, setVerificationFormError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const resolvedName = resolved?.accountNumber === accountNumber && resolved.bankCode === bankCode ? resolved.name : null;

  const soon = () => toast.info(NOT_CONNECTED);
  const profileQuery = useGuideProfile(live);
  const updateProfile = useUpdateGuideProfile();
  const verificationQuery = useGuideVerification(live);
  const submitVerification = useSubmitGuideVerification();
  const uploadDocument = useUploadVerificationDocument();
  const notificationQuery = useNotificationPreferences(live && pane === "notify");
  const updateNotifications = useUpdateNotificationPreferences();
  const payoutsOpen = pane === "payouts";
  const payoutAccount = usePayoutAccount(payoutsOpen);
  const banks = usePaystackBanks(payoutsOpen);
  const payoutHistory = useHostPayoutHistory(payoutsOpen);
  const resolveAccount = useResolvePaystackAccount();
  const saveRecipient = useSavePaystackRecipient();
  const stripeSetup = useStripeSetup();
  const providers = payoutAccount.data ? payoutProviders(payoutAccount.data) : null;
  const passwordDialog = useChangePasswordViewModel({
    open: passwordOpen,
    onClose: () => setPasswordOpen(false),
    onChanged: () => toast.success("Password changed. Your other devices have been signed out."),
  });

  const guide = profileQuery.data;
  const draftValue = (key: DraftKey) => drafts[key] ?? savedValue(guide, key);

  const onVerify = () => {
    setFormError(null);
    setResolved(null);
    setConfirmedName(false);
    if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
      setFormError("Choose a bank and enter its 10-digit account number.");
      return;
    }
    resolveAccount.mutate(
      { accountNumber, bankCode },
      {
        onSuccess: (result) => {
          if (result.account_number !== accountNumber) {
            setFormError("The bank returned a different account number. Please verify it again.");
            return;
          }
          setResolved({ accountNumber, bankCode, name: result.account_name });
        },
        onError: (error) => setFormError(apiErrorMessage(error, "We couldn't verify that account. Check the details and try again.")),
      },
    );
  };

  const onSave = () => {
    setFormError(null);
    if (!user?.id) {
      setFormError("Sign in again before adding a payout account.");
      return;
    }
    if (!bankCode || !resolvedName) {
      setFormError("Verify the account name before saving the bank details.");
      return;
    }
    if (!confirmedName) {
      setFormError("Confirm that the verified account name is correct before saving.");
      return;
    }
    const recipient: PaystackRecipientInput = {
      name: resolvedName,
      account_number: accountNumber,
      bank_code: bankCode,
      currency: "NGN",
      target_id: user.id,
      account_type: "guide",
    };
    saveRecipient.mutate(recipient, {
      onSuccess: () => toast.success("Your Naira payout account is connected."),
      onError: (error) => setFormError(apiErrorMessage(error, "We couldn't save the bank account. Please try again.")),
    });
  };

  const editedPane = live && (pane === "personal" || pane === "public") ? pane : null;
  const profileForm = editedPane
    ? {
        // Nothing to edit until itin has sent the profile.
        loading: profileQuery.isPending,
        error: profileQuery.isError ? apiErrorMessage(profileQuery.error, "Couldn't load your guide profile.") : null,
        fields: PANE_FIELDS[editedPane].map((key) => ({
          key,
          label: FIELD_LABELS[key],
          value: draftValue(key),
          ...(key === "about" ? { multiline: true } : {}),
        })),
        saving: updateProfile.isPending,
        onChange: (field: keyof GuideProfileUpdate, value: string) => setDrafts((current) => ({ ...current, [field]: value })),
        onSave: () => {
          if (!guide) return;
          const keys = PANE_FIELDS[editedPane];
          const change: GuideProfileUpdate = Object.fromEntries(
            keys.map((key) => [key, key === "languages" || key === "specialities" ? parseList(draftValue(key)) : nullableText(draftValue(key))]),
          );
          updateProfile.mutate(change, {
            onSuccess: () => {
              setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key as DraftKey))));
              toast.success("Profile saved.");
            },
            onError: (error) => toast.error(apiErrorMessage(error, "Couldn't save your profile.")),
          });
        },
      }
    : null;

  const verificationType = verificationTypeOverride ?? verificationQuery.data?.id_document_type ?? "";
  const verification = live && pane === "verify"
    ? {
        loading: verificationQuery.isPending,
        error: verificationQuery.isError ? apiErrorMessage(verificationQuery.error, "Couldn't load verification details.") : null,
        status: verificationQuery.data?.status ?? null,
        notes: verificationQuery.data?.notes ?? null,
        submittedOn: verificationQuery.data?.submitted_at ? sessionDate(verificationQuery.data.submitted_at) : null,
        documentType: verificationType,
        documentNumber: verificationNumber,
        documentFile: verificationFile?.name ?? null,
        uploading: uploadDocument.isPending,
        formError: verificationFormError,
        saving: submitVerification.isPending,
        canSubmit:
          !!verificationType.trim() && (!!verificationNumber.trim() || !!verificationFile) && !submitVerification.isPending && !uploadDocument.isPending,
        onDocumentFile: (file: File) => {
          setVerificationFormError(null);
          if (file.size > MAX_DOCUMENT_BYTES) {
            setVerificationFormError("Choose a file of 10 MB or less.");
            return;
          }
          uploadDocument.mutate(file, {
            onSuccess: (url) => setVerificationFile({ name: file.name, url }),
            onError: (error) => setVerificationFormError(apiErrorMessage(error, "Couldn't upload that file. Please try again.")),
          });
        },
        onDocumentTypeChange: (value: string) => {
          setVerificationTypeOverride(value);
          setVerificationFormError(null);
        },
        onDocumentNumberChange: (value: string) => {
          setVerificationNumber(value);
          setVerificationFormError(null);
        },
        onSubmit: () => {
          const idDocumentType = verificationType.trim();
          const idDocumentNumber = verificationNumber.trim();
          if (!idDocumentType || (!idDocumentNumber && !verificationFile)) {
            setVerificationFormError("Enter the document type, then its number or a photo of it.");
            return;
          }
          setVerificationFormError(null);
          submitVerification.mutate(
            {
              id_document_type: idDocumentType,
              ...(idDocumentNumber ? { id_document_number: idDocumentNumber } : {}),
              ...(verificationFile ? { id_document_url: verificationFile.url } : {}),
            },
            {
              onSuccess: () => {
                setVerificationNumber("");
                setVerificationFile(null);
                setVerificationTypeOverride(null);
                toast.success("Verification details submitted.");
              },
              onError: (error) => setVerificationFormError(apiErrorMessage(error, "Couldn't submit verification details.")),
            },
          );
        },
      }
    : null;

  const preferences = notificationQuery.data;
  const notificationRows = preferences
    ? NOTIFICATION_TYPES.filter((type) => !!preferences[type]).map((type) => ({
        key: type,
        label: NOTIFICATION_LABELS[type],
        cells: API_CHANNELS.map((channel) => ({
          on: preferences[type]?.[channel] ?? false,
          locked: LOCKED_NOTIFICATION_TYPES.has(type),
        })),
      }))
    : [];

  const rowsFor = (key: ProfilePaneKey): ProfileRow[] => {
    if (key === "notify" || key === "payouts") return [];
    // A live host's verification is the form below; the design preview keeps its rows.
    if (key === "verify" && verification) return [];
    const rows = profile.rows[key];
    const shown = editedPane === key ? rows.filter((row) => !EDITED_ROWS[editedPane].includes(row.label)) : rows;
    if (!live) return shown;
    const phone = verificationQuery.data?.phone_number;
    return (
      shown
        .map((row) => (key === "personal" && row.label === "Phone number" && phone ? { ...row, value: phone, muted: false } : row))
        // An empty row with a button that does nothing is left out; a filled one just loses the button.
        .filter((row) => rowWorks(key, row) || !row.muted)
        .map((row) => (rowWorks(key, row) ? row : { ...row, action: "" }))
    );
  };

  // The badge waits for a real answer: nothing while loading or when the check failed.
  const verifyLeft = live ? verificationQuery.isSuccess && !identitySent(verificationQuery.data) : profile.verifyLeft > 0;

  return {
    header: {
      title: "Your profile",
      chip: live ? CHIPS[access] : profile.setup ? "Not live yet" : "Live",
      subtitle: "This is what guests see before they book",
      actions: [],
    },
    nav: panes.map((p) => ({
      ...p,
      active: p.key === pane,
      badge: p.key !== "verify" || !verifyLeft ? null : live ? "1 left" : `${profile.verifyLeft} left`,
    })),
    onPane: setPane,
    pane,
    title: PANE_COPY[pane].title,
    subtitle: PANE_COPY[pane].sub,
    rows: rowsFor(pane),
    onRowAction: (row) => {
      if (row.link === "earnings") router.push(`${HOST_PORTAL_BASE}/earnings`);
      else if (row.link === "help") router.push(`${HOST_PORTAL_BASE}/help?guide=1`);
      else if (pane === "security" && row.label === "Password") setPasswordOpen(true);
      else soon();
    },
    preview:
      pane === "public"
        ? guide && live
          ? {
              ...profile.preview,
              name: guide.display_name || "Your name",
              line: [guide.headline, guide.city].filter(Boolean).join(" · ") || "Your public profile",
              badges: [],
              bio: guide.about || "A few lines about you will show here.",
              languages: guide.languages?.join(", ") || "the languages you add",
            }
          : profile.preview
        : null,
    profileForm,
    verification,
    notifications:
      pane === "notify"
        ? {
            channels: NOTIFICATION_CHANNELS,
            rows: notificationRows,
            note: NOTIFICATION_NOTE,
            loading: notificationQuery.isLoading,
            error: notificationQuery.isError ? apiErrorMessage(notificationQuery.error, "Couldn't load notification preferences.") : null,
            saving: updateNotifications.isPending,
            onToggle: (rowIndex, channelIndex) => {
              const row = notificationRows[rowIndex];
              const channel = API_CHANNELS[channelIndex];
              const current = row ? preferences?.[row.key]?.[channel] : undefined;
              if (!row || !channel || current === undefined || row.cells[channelIndex]?.locked) return;
              updateNotifications.mutate({ [row.key]: { [channel]: !current } });
            },
          }
        : null,
    payouts: payoutsOpen
      ? {
          account: providers
            ? { paystackConnected: providers.paystack.connected, stripeConnected: providers.stripe.connected, stripeReady: providers.stripe.ready }
            : null,
          accountLoading: payoutAccount.isPending,
          accountError: payoutAccount.isError ? apiErrorMessage(payoutAccount.error, "Couldn't load your payout account.") : null,
          banks: banks.data ?? [],
          banksLoading: banks.isPending,
          banksError: banks.isError ? apiErrorMessage(banks.error, "Couldn't load available banks. Please retry.") : null,
          bankCode,
          accountNumber,
          resolvedName,
          confirmedName,
          formError,
          verifying: resolveAccount.isPending,
          saving: saveRecipient.isPending,
          startingStripe: stripeSetup.starting,
          history: (payoutHistory.data ?? []).map((payout) => ({
            id: payout.id,
            date: sessionDate(payout.created_at),
            experience: payout.experience_title ?? "Experience",
            currency: payout.currency,
            amount: formatAmount(payout.amount, payout.currency),
          })),
          historyLoading: payoutHistory.isPending,
          historyError: payoutHistory.isError ? apiErrorMessage(payoutHistory.error, "Couldn't load payout history.") : null,
          onBankChange: (code) => {
            setBankCode(code);
            setResolved(null);
            setConfirmedName(false);
            setFormError(null);
          },
          onAccountNumberChange: (number) => {
            setAccountNumber(number.replace(/\D/g, "").slice(0, 10));
            setResolved(null);
            setConfirmedName(false);
            setFormError(null);
          },
          onConfirmNameChange: setConfirmedName,
          onRetryBanks: () => void banks.refetch(),
          onVerify,
          onSave,
          onStripeSetup: stripeSetup.start,
          onRefreshAccount: () => void payoutAccount.refetch(),
        }
      : null,
    tax: pane === "tax" ? { statements: profile.statements, documents: profile.documents, onAction: soon } : null,
    danger: pane === "security" ? { text: closingCopy(profile.closing), onStart: live ? () => router.push(ACCOUNT_SECURITY) : soon } : null,
    passwordDialog,
  };
}
