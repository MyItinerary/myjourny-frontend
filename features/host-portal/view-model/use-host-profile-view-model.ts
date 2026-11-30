import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { useChangePasswordViewModel, type ChangePasswordViewModel } from "@/features/change-password";
import {
  useNotificationPreferences,
  useUpdateNotificationPreferences,
  LOCKED_NOTIFICATION_TYPES,
  NOTIFICATION_TYPES,
  type NotificationChannel,
  type NotificationType,
} from "@/lib/queries/notification-preferences";
import { apiErrorMessage } from "@/lib/api-error";
import { useSession } from "@/lib/auth/session-store";

import { emptyProfile } from "../model/empty-profile";
import {
  closingCopy,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_NOTE,
  PANE_COPY,
  PAYOUT_SCHEDULES,
  PROFILE_PANES,
  SETUP_NOTE,
} from "../model/profile-copy";
import { SAMPLE_PROFILE } from "../model/sample-profile";
import { useGuideProfile, useGuideVerification, useSubmitGuideVerification, useUpdateGuideProfile } from "../model/profile-data";
import type {
  GuideProfile,
  GuideProfileUpdate,
  HostProfile,
  PayoutSchedule,
  ProfilePaneKey,
  ProfileRow,
  SetupTask,
} from "../model/profile.types";
import { HOST_PORTAL_BASE } from "../model/nav";
import type { HostPageHeader } from "./use-host-home-view-model";
import { usePreviewMode } from "./use-preview-mode";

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
  setup: { count: string; percent: number; note: string; tasks: (SetupTask & { onOpen: () => void })[] } | null;
  rows: ProfileRow[];
  onRowAction: (row: ProfileRow) => void;
  preview: HostProfile["preview"] | null;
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
    submittedAt: string | null;
    documentType: string;
    documentNumber: string;
    formError: string | null;
    saving: boolean;
    canSubmit: boolean;
    onDocumentTypeChange: (value: string) => void;
    onDocumentNumberChange: (value: string) => void;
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
    schedules: { key: PayoutSchedule; label: string; sub: string; selected: boolean }[];
    onSchedule: (schedule: PayoutSchedule) => void;
  } | null;
  tax: { statements: HostProfile["statements"]; documents: HostProfile["documents"]; onAction: () => void } | null;
  danger: { text: string; onStart: () => void } | null;
  passwordDialog: ChangePasswordViewModel;
};

const NOT_CONNECTED = "This will work once your profile is connected.";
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
type ProfileDraft = Record<"display_name" | "headline" | "about" | "city" | "languages" | "specialities", string>;

const asText = (value: string | null | undefined) => value ?? "";
const asListText = (value: string[] | null | undefined) => value?.join(", ") ?? "";
const parseList = (value: string) => value.split(",").map((item) => item.trim()).filter(Boolean);
const nullableText = (value: string) => value.trim() || null;

function profileRows(profile: GuideProfile | undefined, pane: "personal" | "public", fallback: ProfileRow[]): ProfileRow[] {
  if (!profile) return fallback;
  if (pane === "personal") {
    return [
      { label: "Display name", value: profile.display_name || "Not provided", action: "Edit", muted: !profile.display_name },
      { label: "City", value: profile.city || "Not provided", action: "Edit", muted: !profile.city },
    ];
  }
  return [
    { label: "Headline", value: profile.headline || "Not provided", action: "Edit", muted: !profile.headline },
    { label: "About you", value: profile.about || "Not provided", action: "Edit", muted: !profile.about },
    { label: "Languages", value: profile.languages?.join(", ") || "Not provided", action: "Edit", muted: !profile.languages?.length },
    { label: "Specialities", value: profile.specialities?.join(", ") || "Not provided", action: "Edit", muted: !profile.specialities?.length },
  ];
}

export function useHostProfileViewModel(): HostProfileViewModel {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useSession();
  const previewMode = usePreviewMode();
  const fallbackProfile = previewMode === "full" && process.env.NODE_ENV !== "production" ? SAMPLE_PROFILE : emptyProfile(user);
  const profileQuery = useGuideProfile();
  const updateProfile = useUpdateGuideProfile();
  const verificationQuery = useGuideVerification();
  const submitVerification = useSubmitGuideVerification();
  const notificationQuery = useNotificationPreferences();
  const updateNotifications = useUpdateNotificationPreferences();

  const fromUrl = params.get("pane");
  const [pane, setPane] = useState<ProfilePaneKey>(isPane(fromUrl) ? fromUrl : "personal");
  const [scheduleOverride, setSchedule] = useState<PayoutSchedule | null>(null);
  const [draftOverrides, setDraftOverrides] = useState<Partial<Record<keyof ProfileDraft, string>>>({});
  const [verificationTypeOverride, setVerificationTypeOverride] = useState<string | null>(null);
  const [verificationNumber, setVerificationNumber] = useState("");
  const [verificationFormError, setVerificationFormError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const soon = () => toast.info(NOT_CONNECTED);
  const profile = profileQuery.data;
  const draft = {
    display_name: draftOverrides.display_name ?? asText(profile?.display_name),
    headline: draftOverrides.headline ?? asText(profile?.headline),
    about: draftOverrides.about ?? asText(profile?.about),
    city: draftOverrides.city ?? asText(profile?.city),
    languages: draftOverrides.languages ?? asListText(profile?.languages),
    specialities: draftOverrides.specialities ?? asListText(profile?.specialities),
  };
  const verificationType = verificationTypeOverride ?? verificationQuery.data?.id_document_type ?? "";
  const schedule = scheduleOverride ?? fallbackProfile.schedule;
  const setupTasks = fallbackProfile.setup?.map((task) => {
    if (task.pane === "verify") return { ...task, done: verificationQuery.data?.status === "approved" };
    if (task.pane === "public") return { ...task, done: !!profile?.headline && !!profile.about };
    return task;
  });
  const doneTasks = setupTasks?.filter((task) => task.done).length ?? 0;
  const formError = profileQuery.isError
    ? apiErrorMessage(profileQuery.error, "Couldn't load your guide profile.")
    : null;

  const profileFields: ProfileEditField[] = pane === "personal"
    ? [
        { key: "display_name", label: "Display name", value: draft.display_name },
        { key: "city", label: "City", value: draft.city },
      ]
    : [
        { key: "headline", label: "Headline", value: draft.headline },
        { key: "about", label: "About you", value: draft.about, multiline: true },
        { key: "languages", label: "Languages", value: draft.languages },
        { key: "specialities", label: "Specialities", value: draft.specialities },
      ];

  const profileForm = pane === "personal" || pane === "public"
    ? {
        loading: profileQuery.isLoading,
        error: formError,
        fields: profileFields,
        saving: updateProfile.isPending,
        onChange: (field: keyof GuideProfileUpdate, value: string) =>
          setDraftOverrides((current) => ({ ...current, [field]: value })),
        onSave: () => {
          if (!profile) return;
          const change: GuideProfileUpdate = pane === "personal"
            ? { display_name: nullableText(draft.display_name), city: nullableText(draft.city) }
            : {
                headline: nullableText(draft.headline),
                about: nullableText(draft.about),
                languages: parseList(draft.languages),
                specialities: parseList(draft.specialities),
              };
          updateProfile.mutate(change, {
            onSuccess: () => {
              setDraftOverrides({});
              toast.success("Profile saved.");
            },
            onError: (error) => toast.error(apiErrorMessage(error, "Couldn't save your profile.")),
          });
        },
      }
    : null;

  const verification = pane === "verify"
    ? {
        loading: verificationQuery.isLoading,
        error: verificationQuery.isError
          ? apiErrorMessage(verificationQuery.error, "Couldn't load verification details.")
          : null,
        status: verificationQuery.data?.status ?? null,
        notes: verificationQuery.data?.notes ?? null,
        submittedAt: verificationQuery.data?.submitted_at ?? null,
        documentType: verificationType,
        documentNumber: verificationNumber,
        formError: verificationFormError,
        saving: submitVerification.isPending,
        canSubmit: !!verificationType.trim() && !!verificationNumber.trim() && !submitVerification.isPending,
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
          if (!idDocumentType || !idDocumentNumber) {
            setVerificationFormError("Enter the document type and number to submit.");
            return;
          }
          setVerificationFormError(null);
          submitVerification.mutate(
            { id_document_type: idDocumentType, id_document_number: idDocumentNumber },
            {
              onSuccess: () => {
                setVerificationNumber("");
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

  const notifications = pane === "notify"
    ? {
        channels: NOTIFICATION_CHANNELS,
        rows: notificationRows,
        note: NOTIFICATION_NOTE,
        loading: notificationQuery.isLoading,
        error: notificationQuery.isError
          ? apiErrorMessage(notificationQuery.error, "Couldn't load notification preferences.")
          : null,
        saving: updateNotifications.isPending,
        onToggle: (rowIndex: number, channelIndex: number) => {
          const row = notificationRows[rowIndex];
          const channel = API_CHANNELS[channelIndex];
          const current = preferences?.[row?.key]?.[channel];
          if (!row || !channel || current === undefined || row.cells[channelIndex]?.locked) return;
          updateNotifications.mutate({ [row.key]: { [channel]: !current } });
        },
      }
    : null;

  const profileForPreview = profile
    ? {
        name: profile.display_name || "Your name",
        line: [profile.headline, profile.city].filter(Boolean).join(" · ") || "Your public profile",
        badges: [],
        bio: profile.about || "A few lines about you will show here.",
        languages: profile.languages?.join(", ") || "the languages you add",
      }
    : fallbackProfile.preview;
  const passwordDialog = useChangePasswordViewModel({
    open: passwordOpen,
    onClose: () => setPasswordOpen(false),
    onChanged: () => toast.success("Password changed. Your other devices have been signed out."),
  });

  return {
    header: {
      title: "Your profile",
      chip: fallbackProfile.setup ? "Not live yet" : "Live",
      subtitle: "This is what guests see before they book",
      actions: [{ label: "View as a guest", onClick: soon, primary: false }],
    },
    nav: PROFILE_PANES.map((item) => ({
      ...item,
      active: item.key === pane,
      badge:
        item.key === "verify" && !verificationQuery.isLoading &&
        (!verificationQuery.data || verificationQuery.data.status === "rejected")
          ? "1 left"
          : null,
    })),
    onPane: setPane,
    pane,
    title: PANE_COPY[pane].title,
    subtitle: PANE_COPY[pane].sub,
    setup:
      pane === "personal" && setupTasks
        ? {
            count: `${doneTasks} of ${setupTasks.length} done`,
            percent: Math.max(6, Math.round((doneTasks / setupTasks.length) * 100)),
            note: SETUP_NOTE,
            tasks: setupTasks.map((task) => ({ ...task, onOpen: () => setPane(task.pane) })),
          }
        : null,
    rows: pane === "notify" ? [] : pane === "personal" || pane === "public"
      ? profileRows(profile, pane, fallbackProfile.rows[pane])
      : fallbackProfile.rows[pane],
    onRowAction: (row) => {
      if (row.link === "earnings") router.push(`${HOST_PORTAL_BASE}/earnings`);
      else if (row.link === "help") router.push(`${HOST_PORTAL_BASE}/help?guide=1`);
      else if (pane === "security" && row.label === "Password") setPasswordOpen(true);
      else soon();
    },
    preview: pane === "public" ? profileForPreview : null,
    profileForm,
    verification,
    notifications,
    payouts:
      pane === "payouts"
        ? {
            schedules: PAYOUT_SCHEDULES.map((item) => ({ ...item, selected: item.key === schedule })),
            onSchedule: setSchedule,
          }
        : null,
    tax: pane === "tax" ? { statements: fallbackProfile.statements, documents: fallbackProfile.documents, onAction: soon } : null,
    danger: pane === "security" ? { text: closingCopy(fallbackProfile.closing), onStart: soon } : null,
    passwordDialog,
  };
}
