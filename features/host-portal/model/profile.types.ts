import type { ListingStatus } from "./home.types";

export type ProfilePaneKey = "personal" | "public" | "verify" | "notify" | "payouts" | "tax" | "security";

/** What a row's button does: a change we can't save yet, or a trip to another page. */
export type ProfileRowLink = "earnings" | "help";

export type ProfileRow = {
  label: string;
  value: string;
  /** "Edit", "Add", "View"... */
  action: string;
  /** Greyed, for "Not provided". */
  muted?: boolean;
  chip?: { text: string; kind: ListingStatus };
  help?: string;
  link?: ProfileRowLink;
};

export type SetupTask = { title: string; body: string; pane: ProfilePaneKey; done: boolean };

export type ProfileDocument = { name: string; sub: string; checked: boolean; action: string };

export type ProfileStatement = { year: string; sub: string };

export type GuideProfile = {
  id: string;
  display_name: string | null;
  headline: string | null;
  about: string | null;
  city: string | null;
  languages: string[] | null;
  specialities: string[] | null;
};

export type GuideProfileUpdate = Partial<Pick<GuideProfile,
  "display_name" | "headline" | "about" | "city" | "languages" | "specialities"
>>;

export type GuideVerification = {
  id: number;
  guide_id: string;
  status: "pending" | "approved" | "rejected";
  applicant_type?: "individual" | "business" | null;
  id_document_type: string | null;
  id_document_number: string | null;
  id_document_url: string | null;
  /** From the application. */
  phone_number?: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  notes: string | null;
};

export type GuideVerificationSubmission = {
  id_document_type: string;
  id_document_number?: string;
  id_document_url?: string;
};

export type PublicPreview = {
  name: string;
  /** "Photographer · Lagos · hosting since 2026" */
  line: string;
  badges: string[];
  bio: string;
  /** "English, Yoruba and Pidgin" */
  languages: string;
};


export type HostProfile = {
  /** Set while the host still has to finish getting set up. */
  setup: SetupTask[] | null;
  /** Verification steps still to do, for the design preview and a host itin hasn't answered for. */
  verifyLeft: number;
  rows: Record<Exclude<ProfilePaneKey, "notify">, ProfileRow[]>;
  statements: ProfileStatement[];
  documents: ProfileDocument[];
  preview: PublicPreview;
  /** What's holding up closing the account. */
  closing: { upcoming: number; guests: number };
};
