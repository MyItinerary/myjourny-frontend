import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { apiErrorMessage } from "@/lib/api-error";

import { dateKey, longDate, parseKey } from "../model/calendar";
import { useListingDraft, useSampleDraft } from "../model/draft-store";
import { useHostAccess } from "../model/host-access";
import {
  fetchListingForEdit,
  fetchPlacePin,
  uploadPhoto,
  useInterestTree,
  usePlaceSearch,
  useSaveListing,
} from "../model/listing-builder-api";
import {
  ACCESS_OPTIONS,
  AGE_POLICIES,
  isPinned,
  firstIncomplete,
  subcategoryGroups,
  BOOKING_TYPES,
  cancelHoursOf,
  cancelNoticesFor,
  CATEGORIES,
  checklistFor,
  COMMISSION_PERCENT,
  DIETS,
  LANGUAGES,
  doneCountOf,
  EVERY_OPTIONS,
  FITNESS_LEVELS,
  endTime,
  formatTime,
  hoursBetween,
  needsAge,
  photoHint,
  photoLabel,
  priceBreakdown,
  REFUND_POLICIES,
  sectionsDone,
  slotSummary,
  STEP_LABELS,
  SUBCATEGORIES,
  SWIM_CHOICES,
  TAGS,
  timeChoices,
  timeRange,
  upcomingDates,
  WEEK_DAYS,
  WHEN_TYPES,
  wordCount,
  capWords,
  DESC_MAX_WORDS,
  COUNTRIES,
  HOOK_MAX_CHARS,
  HOOK_MAX_WORDS,
  wordCountLine,
  descShortBy,
} from "../model/listing-draft";
import type {
  Accessibility,
  AgePolicy,
  BookingType,
  BuilderStep,
  BasicsField,
  BuilderStepNumber,
  ChecklistItem,
  Choice,
  FitnessLevel,
  ListingDraft,
  ListKey,
  PlaceResult,
  PlaceSuggestion,
  PriceBreakdown,
  RefundPolicy,
  ToggleKey,
} from "../model/listing-draft.types";
import { draftFromExperience, orderedPhotos, toDraftPayload, toExperiencePayload } from "../model/listing-payload";
import { mainFirstOrder, makeMain, MAX_LOCATIONS } from "../model/listing-locations";
import { draftFromTemplate, hasContent, templateById } from "../model/listing-templates";
import { rememberSavedListing } from "../model/last-saved";
import { HOST_PORTAL_BASE } from "../model/nav";
import {
  ADDON_UNITS,
  blankAddon,
  blankDiscount,
  blankTicket,
  countsGuests,
  GUEST_TYPES,
  RULE_DAYS,
  ticketReady,
  TICKET_UNITS,
} from "../model/listing-pricing";
import type { DraftAddon, DraftDiscount, DraftPricing, DraftTicket } from "../model/listing-pricing.types";
import { draftSummary, type SummaryRow } from "../model/listing-summary";
import { POPULAR_LOCATIONS } from "../model/popular-locations";
import type { HostPageHeader } from "./use-host-home-view-model";
import { usePreviewMode } from "./use-preview-mode";
import { useToday } from "./use-today";

export type BuilderOptions = {
  categories: readonly string[];
  /** Each category picked, with its subcategories. */
  subGroups: { category: string; subs: string[] }[];
  tags: string[];
  diets: string[];
  languages: { code: string; label: string }[];
  weekDays: string[];
  whenTypes: typeof WHEN_TYPES;
  everyOptions: typeof EVERY_OPTIONS;
  fitnessLevels: Choice<FitnessLevel>[];
  agePolicies: Choice<AgePolicy>[];
  accessOptions: Choice<Accessibility>[];
  swimChoices: typeof SWIM_CHOICES;
  refundPolicies: Choice<RefundPolicy>[];
};

/** A date field that opens the app's calendar in a dropdown. */
export type DateFieldModel = {
  /** "Saturday 19 December 2026", or null before one is picked. */
  value: string | null;
  selected: Date | null;
  /** The first day that can be picked. */
  min: Date;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sets the date and closes the calendar. */
  onPick: (date: Date) => void;
  /** Empties an optional date; null when the date is required. */
  onClear: (() => void) | null;
};

export type HostListingBuilderViewModel = {
  header: HostPageHeader;
  steps: BuilderStep[];
  step: BuilderStepNumber;
  doneCount: number;
  /** Steps finished out of every step in the stepper, for the progress bar. */
  progress: { done: number; total: number };
  /** The mobile "All steps" sheet. */
  sheet: { open: boolean; onToggle: () => void };
  /** Step bar copy for the current step. */
  stepBar: { eyebrow: string; title: string; attention: string | null; canPrev: boolean; canNext: boolean };
  onStep: (step: number) => void;
  onBack: () => void;
  onNext: () => void;
  nextLabel: string;
  /** False until this step's required details are filled in. */
  canContinue: boolean;
  onSaveLater: () => void;
  onPublish: () => void;
  canPublish: boolean;
  /** Publishing or saving right now. */
  publishing: boolean;
  /** Why this guide can't publish yet, if they can't. */
  publishBlock: string | null;
  /** Editing a listing that's already in itin. */
  editing: boolean;
  /** Fetching the listing being edited. */
  loadingListing: boolean;
  /** Photos still uploading. */
  uploading: number;
  draft: ListingDraft;
  options: BuilderOptions;
  /** Text and number fields. */
  onField: <K extends keyof ListingDraft>(key: K, value: ListingDraft[K]) => void;
  /** The first step's field last clicked into, so its writing tip shows. It stays after the host
   * clicks away, so they can copy from it. Null until they've clicked into one. */
  tip: BasicsField | null;
  onFocusField: (field: BasicsField) => void;
  /** The "why categories and tags matter" card, once the host has spent two minutes on that step. */
  categoryTip: boolean;
  onToggle: (key: ToggleKey, value: string) => void;
  /** How often a repeating schedule runs: every day, or every week, two weeks or month on the days picked. */
  howOften: { key: string; label: string; selected: boolean; onPick: () => void }[];
  /** Picks or unpicks a category; unpicking drops its subcategories too. */
  onPickCategory: (category: string) => void;
  onListSet: (key: ListKey, index: number, value: string) => void;
  onListAdd: (key: ListKey) => void;
  onListDel: (key: ListKey, index: number) => void;
  onAddPhotos: (files: File[]) => void;
  onMeetPhoto: (file: File | undefined) => void;
  /** The photos in the order guests see them; the first is the main photo. */
  photos: string[];
  /** Moves a photo from one place to another, by drag and drop or the arrow keys. */
  onReorderPhoto: (from: number, to: number) => void;
  onDeletePhoto: (index: number) => void;
  /** How guests book and what happens if they cancel. */
  booking: {
    types: { key: BookingType; label: string; sub: string; selected: boolean }[];
    onType: (type: BookingType) => void;
  };
  /** "If a guest cancels": how long before the start a guest can cancel for a full refund. */
  cancellation: {
    notices: { hours: number; label: string; sub: string; selected: boolean; onPick: () => void }[];
    /** Set when the listing has a policy our team set, which picking a notice replaces. */
    teamNote: string | null;
  };
  /** The review page: what the host entered on each step, with a way back to edit it. */
  review: {
    n: BuilderStepNumber;
    label: string;
    /** Has everything it needs. */
    ok: boolean;
    optional: boolean;
    rows: SummaryRow[];
    onEdit: () => void;
  }[];
  /** Bringing in reviews from other places. */
  reviews: {
    platforms: string[];
    selected: string;
    url: string;
    urlPlaceholder: string;
    canImport: boolean;
    onSelect: (platform: string) => void;
    onUrl: (url: string) => void;
    onImport: () => void;
  };
  /** Tickets, add-ons and discounts on the price step. */
  pricing: PricingEditor;
  place: {
    query: string;
    /** The search's dropdown is showing: results, or the offer to use what was typed. */
    open: boolean;
    /** Places matching what's typed, each marked when it's already picked. */
    results: (PlaceSuggestion & { picked: boolean })[];
    /** Searched, and nothing matched. */
    noMatch: boolean;
    /** The locations picked, numbered as guests see them: the main meeting point first, then the
     * rest as picked. Each has a remove button, and each other one on the map can become the main one. */
    selected: { key: string; number: number; name: string; pinned: boolean; main: boolean; onRemove: () => void; onMakeMain: (() => void) | null }[];
    /** As many locations as a listing can have are picked. */
    full: boolean;
    maxLocations: number;
    /** Popular places not picked yet, to pick without searching. */
    suggestions: { key: string; name: string; onPick: () => void }[];
    /** Some locations are picked but none is on the map. */
    needsPin: boolean;
    /** The country places are searched in, and the ones to choose from. */
    country: string;
    countries: string[];
    onCountry: (country: string) => void;
    onQuery: (query: string) => void;
    onOpen: () => void;
    onClose: () => void;
    /** Picks a search result, or unpicks it when it's already picked. The search then clears and closes,
     * and the place joins the list once Google has said where it is. */
    onToggle: (place: PlaceSuggestion) => void;
    /** Adds what was typed, with no pin. */
    onUseTyped: () => void;
  };
  derived: {
    titleCount: number;
    descWords: number;
    /** "40 of 100 words" */
    hookCount: string;
    /** "120 of 1,000 words" */
    descCount: string;
    /** Why the long description isn't long enough yet. */
    descError: string | null;
    upcoming: string[];
    slotSummary: string;
    /** A one-off's date. */
    date: DateFieldModel;
    /** When a repeating schedule stops. Optional: clearing it runs on. */
    until: DateFieldModel;
    /** A repeating schedule's hours. Picking an end time sets how long it lasts; moving the start keeps the end. */
    hours: { start: string; end: string; onStart: (time: string) => void; onEnd: (time: string) => void };
    /** Start time picker helpers. */
    times: { choices: (current: string) => string[]; format: (time: string) => string; range: (start: string) => string };
    price: PriceBreakdown;
    commissionPercent: number;
    photoLabel: string;
    photoHint: string;
    checklist: ChecklistItem[];
    /** The age box shows for these policies. */
    needsAge: boolean;
  };
};

const LISTINGS = `${HOST_PORTAL_BASE}/listings`;
/** Reviews are optional and sit just before the last look. */
const REVIEWS_STEP = 9;
const BOOKING_STEP = 10;
/** The same place: same name and the same pin. */
const samePlace = (a: { name: string; lat: number | null; lng: number | null }, b: { name: string; lat: number; lng: number }) =>
  a.name === b.name.slice(0, 120) && a.lat === b.lat && a.lng === b.lng;
const PIN_FAILED = "Couldn't put that place on the map. Pick it again.";
const newPlaceSession = () => crypto.randomUUID();
/** The suggestion's name as it's kept on the listing. */
const placeName = (name: string) => name.slice(0, 120);
const CATEGORY_STEP = 2;
const CATEGORY_TIP_DELAY_MS = 2 * 60 * 1000;
export type PricingEditor = {
  tickets: DraftTicket[];
  addons: DraftAddon[];
  discounts: DraftDiscount[];
  units: { ticket: typeof TICKET_UNITS; addon: typeof ADDON_UNITS; guest: typeof GUEST_TYPES; days: string[] };
  /** A group discount needs a ticket charged per guest. */
  canGroupDiscount: boolean;
  /** A day-of-week rate needs a repeating schedule and a priced ticket to put it on. */
  canDayRate: boolean;
  /** Why a discount of that kind can't be added yet, or null. */
  groupHint: string | null;
  dayRateHint: string | null;
  onTicket: (key: string, patch: Partial<DraftTicket>) => void;
  onAddTicket: () => void;
  onRemoveTicket: (key: string) => void;
  onAddon: (key: string, patch: Partial<DraftAddon>) => void;
  onAddAddon: () => void;
  onRemoveAddon: (key: string) => void;
  onDiscount: (key: string, patch: Partial<DraftDiscount>) => void;
  onAddDiscount: (kind: DraftDiscount["kind"]) => void;
  onRemoveDiscount: (key: string) => void;
  onToggleDay: (key: string, day: number) => void;
};

function pricingEditor(draft: ListingDraft, update: (fn: (d: ListingDraft) => ListingDraft) => void): PricingEditor {
  const { tickets, addons, discounts } = draft.pricing;
  const change = (fn: (p: DraftPricing) => DraftPricing) => update((d) => ({ ...d, pricing: fn(d.pricing) }));
  const patchBy = <T extends { key: string }>(list: T[], key: string, patch: Partial<T>) => list.map((x) => (x.key === key ? { ...x, ...patch } : x));
  const canGroupDiscount = countsGuests(tickets);
  const canDayRate = draft.whenType === "recurring" && tickets.some(ticketReady);
  return {
    tickets,
    addons,
    discounts,
    units: { ticket: TICKET_UNITS, addon: ADDON_UNITS, guest: GUEST_TYPES, days: RULE_DAYS },
    canGroupDiscount,
    canDayRate,
    groupHint: canGroupDiscount ? null : "Add a ticket charged per person first. A group discount counts guests.",
    dayRateHint: canDayRate ? null : "Day rates are for experiences that repeat. Set a repeating schedule and a ticket price first.",
    onTicket: (key, patch) => change((p) => ({ ...p, tickets: patchBy(p.tickets, key, patch) })),
    onAddTicket: () => change((p) => ({ ...p, tickets: [...p.tickets, blankTicket()] })),
    // A day rate belongs to its ticket, so it goes with it.
    onRemoveTicket: (key) =>
      change((p) => (p.tickets.length < 2 ? p : { ...p, tickets: p.tickets.filter((t) => t.key !== key), discounts: p.discounts.filter((x) => x.ticketKey !== key) })),
    onAddon: (key, patch) => change((p) => ({ ...p, addons: patchBy(p.addons, key, patch) })),
    onAddAddon: () => change((p) => ({ ...p, addons: [...p.addons, blankAddon()] })),
    onRemoveAddon: (key) => change((p) => ({ ...p, addons: p.addons.filter((a) => a.key !== key) })),
    onDiscount: (key, patch) => change((p) => ({ ...p, discounts: patchBy(p.discounts, key, patch) })),
    onAddDiscount: (kind) =>
      change((p) => ({ ...p, discounts: [...p.discounts, blankDiscount({ kind, ticketKey: kind === "day_of_week" ? (p.tickets.find(ticketReady)?.key ?? "") : "" })] })),
    onRemoveDiscount: (key) => change((p) => ({ ...p, discounts: p.discounts.filter((x) => x.key !== key) })),
    onToggleDay: (key, day) =>
      change((p) => ({ ...p, discounts: p.discounts.map((x) => (x.key === key ? { ...x, days: x.days.includes(day) ? x.days.filter((d) => d !== day) : [...x.days, day].sort() } : x)) })),
  };
}

type WordLimited = "hook" | "desc";
const WORD_LIMITS: Record<WordLimited, number> = { hook: HOOK_MAX_WORDS, desc: DESC_MAX_WORDS };
const REVIEW_STEP = 11;
const REVIEW_PLATFORMS = ["Google", "TripAdvisor", "Facebook", "Instagram"];
const REVIEW_LINK_HINTS: Record<string, string> = {
  Google: "Paste your Google Maps or business link",
  TripAdvisor: "Paste your TripAdvisor page link",
  Facebook: "Paste your Facebook page link",
  Instagram: "Paste your Instagram profile link",
};
const NOT_APPROVED = "You can publish once your guide application is approved.";
const NO_PHOTOS_YET = "You can add photos once your guide application is approved. Everything else can be filled in now.";

/** What itin said was wrong, in a sentence. A publish missing details answers
 * with { message, missing } rather than a string. */
function publishError(error: unknown): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (detail && typeof detail === "object" && !Array.isArray(detail) && "message" in detail) return String(detail.message);
  return apiErrorMessage(error, "Couldn't publish the experience. Please try again.");
}

/** Waits until typing stops for a moment. */
function useDebounced(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

export function useHostListingBuilderViewModel(): HostListingBuilderViewModel {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("id");
  const templateId = params.get("template");
  const stored = useListingDraft(editId);
  const sampleStore = useSampleDraft();
  // The corner switch's "Filled" preview shows the design's sample experience.
  const sample = usePreviewMode() === "full" && process.env.NODE_ENV !== "production" && !editId;
  const { draft, update, load, clear } = sample ? sampleStore : stored;
  const today = useToday();
  const access = useHostAccess();
  const { tree, ready: treeReady } = useInterestTree();
  const save = useSaveListing();
  const [step, setStep] = useState<BuilderStepNumber>(1);
  const [query, setQuery] = useState("");
  const [placeOpen, setPlaceOpen] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [tip, setTip] = useState<BasicsField | null>(null);
  // At most one date calendar is open at a time.
  const [openDate, setOpenDate] = useState<"date" | "until" | null>(null);
  // Each move between steps is a new visit. The category tip belongs to the visit it waited through.
  const [visit, setVisit] = useState(0);
  const [tipVisit, setTipVisit] = useState(-1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [bookingType, setBookingType] = useState<BookingType | "">("");
  const [reviewPlatform, setReviewPlatform] = useState("");
  const [reviewUrl, setReviewUrl] = useState("");
  const [visited, setVisited] = useState<ReadonlySet<number>>(() => new Set([1]));

  // Editing: load the listing into the draft once, unless this draft already is it.
  const loadForEdit = Boolean(editId) && draft.editingId !== editId;
  const listing = useQuery({
    queryKey: ["guide", "experiences", editId, "edit"],
    queryFn: () => fetchListingForEdit(editId!),
    // Categories first, so the listing's category can be named in the picker.
    enabled: loadForEdit && treeReady,
    // Every visit gets the experience as it is now, not a copy from before it was last saved.
    gcTime: 0,
  });
  useEffect(() => {
    if (loadForEdit && listing.data) load(draftFromExperience(listing.data.experience, tree, listing.data.pricing));
  }, [loadForEdit, listing.data, tree, load]);

  // Starting from a template: fill in a fresh draft once, then drop it from the
  // address so a reload doesn't fill it in again. A draft in progress can be
  // brought back.
  const appliedTemplate = useRef<string | null>(null);
  useEffect(() => {
    if (editId || !templateId || appliedTemplate.current === templateId) return;
    appliedTemplate.current = templateId;
    router.replace(`${LISTINGS}/new`);
    const template = templateById(templateId);
    if (!template) return;
    let previous: ListingDraft | null = null;
    update((current) => {
      previous = current;
      return draftFromTemplate(template);
    });
    const replaced = previous as ListingDraft | null;
    if (replaced && hasContent(replaced) && !replaced.editingId) {
      toast(`Started from "${template.card.title}". It replaced the draft you had.`, {
        action: { label: "Bring it back", onClick: () => update(() => replaced) },
      });
    }
  }, [editId, templateId, router, update]);

  const childrenOf = (category: string) =>
    tree.length ? (tree.find((c) => c.text === category)?.children ?? []).map((c) => c.text) : (SUBCATEGORIES[category] ?? []);
  const subGroups = subcategoryGroups(draft.cats, childrenOf);
  const summary = draftSummary(draft);
  const subsAvailable = subGroups.length > 0;
  const done = sectionsDone(draft, subsAvailable);
  const doneCount = doneCountOf(draft, subsAvailable);
  const publishBlock = access === "approved" ? null : NOT_APPROVED;
  const canPublish = doneCount === 8 && !publishBlock && !save.isPending && uploading === 0;

  const set = <K extends keyof ListingDraft>(key: K, value: ListingDraft[K]) =>
    update((d) => {
      if (!(key in WORD_LIMITS)) return { ...d, [key]: value };
      const words = capWords(value as string, WORD_LIMITS[key as WordLimited]);
      return { ...d, [key]: key === "hook" ? words.slice(0, HOOK_MAX_CHARS) : words };
    });
  // Each required step has to be filled in before the host moves past it.
  const daily = draft.every === 1 && WEEK_DAYS.every((day) => draft.days.includes(day));
  const furthest = firstIncomplete(draft, subsAvailable);
  const go = useCallback((n: number) => {
    const next = Math.min(furthest, Math.max(1, n)) as BuilderStepNumber;
    setStep(next);
    setVisit((v) => v + 1);
    setSheetOpen(false);
    setVisited((seen) => (seen.has(next) ? seen : new Set(seen).add(next)));
  }, [furthest]);
  // Someone still on the category step after two minutes may be stuck: offer the tip.
  useEffect(() => {
    if (step !== CATEGORY_STEP) return;
    const timer = setTimeout(() => setTipVisit(visit), CATEGORY_TIP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [step, visit]);
  // Alt+Up and Alt+Down move between steps.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault();
      go(step + (e.key === "ArrowDown" ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go]);

  const typing = query.trim().length > 0;
  const searchFor = useDebounced(typing ? query : "", 400);
  // One Google search session per pick: the typing and the pick are billed together.
  const [placeSession, setPlaceSession] = useState(newPlaceSession);
  // Anywhere: the city comes from the place picked, not the other way round.
  const search = usePlaceSearch(searchFor, "", placeSession);
  const results = typing && searchFor === query ? (search.data ?? []) : [];
  const searched = typing && searchFor === query && (search.isSuccess || search.isError || query.trim().length < 3);

  const dateField = (key: "date" | "until", optional: boolean): DateFieldModel => {
    const value = draft[key];
    return {
      value: value ? `${longDate(value)} ${parseKey(value).getFullYear()}` : null,
      selected: value ? parseKey(value) : null,
      min: today ? parseKey(today) : new Date(),
      open: openDate === key,
      onOpenChange: (open) => setOpenDate(open ? key : null),
      onPick: (date) => {
        set(key, dateKey(date));
        setOpenDate(null);
      },
      onClear: optional && value ? () => set(key, "") : null,
    };
  };

  /** Adds a place with its pin, unless it's already there or the listing is full. The first
   * place picked says which city and area the experience is in. */
  const addPlace = (place: PlaceResult) =>
    update((d) => {
      if (d.locations.length >= MAX_LOCATIONS || d.locations.some((l) => l.name === placeName(place.name))) return d;
      const first = d.locations.length === 0;
      return {
        ...d,
        locations: [...d.locations, { name: placeName(place.name), lat: place.lat, lng: place.lng }],
        ...(first ? { city: place.city ?? d.city, area: place.district ?? d.area } : {}),
      };
    });

  /** Picks a popular place, or unpicks it when it's already picked. */
  const togglePlace = (place: PlaceResult) => {
    if (draft.locations.some((l) => samePlace(l, place))) update((d) => ({ ...d, locations: d.locations.filter((l) => !samePlace(l, place)) }));
    else addPlace(place);
  };

  /** Picks a search result, or unpicks it when it's already picked. The name is in the list at once
   * from the search; the pin, and the city it's in, follow once Google says where the place is. */
  const toggleSuggestion = (suggestion: PlaceSuggestion) => {
    const name = placeName(suggestion.name);
    if (draft.locations.some((l) => l.name === name)) {
      update((d) => ({ ...d, locations: d.locations.filter((l) => l.name !== name) }));
      return;
    }
    if (draft.locations.length >= MAX_LOCATIONS) return;
    // The session that did the typing goes on the pick; the next search starts a new one.
    const session = placeSession;
    setPlaceSession(newPlaceSession());
    fetchPlacePin(suggestion.placeId, session)
      .then((pin) => addPlace({ name: suggestion.name, area: suggestion.area, ...pin }))
      .catch(() => toast.error(PIN_FAILED));
  };

  // Photos go to Cloudinary as soon as they're picked; the draft keeps their
  // links, in the order they were picked.
  const upload = async (files: File[], onDone: (urls: string[]) => void) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return;
    // itin only takes photos from an approved guide.
    if (access === "pending" || access === "rejected") {
      toast.info(NO_PHOTOS_YET);
      return;
    }
    setUploading((n) => n + images.length);
    const urls = await Promise.all(
      images.map(async (file) => {
        try {
          return await uploadPhoto(file);
        } catch (error) {
          // Say why when itin does (for example, an account that can't upload yet).
          toast.error(apiErrorMessage(error, `Couldn't upload ${file.name}. Please try again.`));
          return null;
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
    const uploaded = urls.filter((url): url is string => url !== null);
    if (uploaded.length) onDone(uploaded);
  };

  const publish = () => {
    if (sample) {
      toast.info("This is the sample experience, so nothing was published.");
      return;
    }
    if (!canPublish || !today) return;
    const editing = Boolean(draft.editingId);
    save.mutate(
      { id: draft.editingId, payload: toExperiencePayload(draft, tree, today), pricing: draft.pricing },
      {
        onSuccess: () => {
          clear();
          toast.success(editing ? "Your changes are live" : "Your experience is live");
          router.push(LISTINGS);
        },
        onError: (error) => toast.error(publishError(error)),
      },
    );
  };

  /** Keeps the listing in itin, not live, so it shows on Experiences and on any device. A live
   * listing's changes stay on this computer instead: saving them would put them in front of
   * travellers. So does anything before the guide is approved, or before it has a title. */
  const saveLater = () => {
    const keepHere = (message: string) => {
      toast.success(message);
      router.push(LISTINGS);
    };
    if (sample) return keepHere("Saved. Pick it up again from Experiences.");
    if (draft.editingId && draft.editingStatus !== "INACTIVE" && draft.editingStatus !== "DRAFT")
      return keepHere("Your changes are kept on this computer. They go live when you publish them.");
    if (access !== "approved") return keepHere("Saved on this computer. You can publish once your guide application is approved.");
    if (!draft.title.trim()) {
      toast.error("Give your experience a title first, so you can find it on Experiences.");
      go(1);
      return;
    }
    if (!today || save.isPending) return;
    save.mutate(
      { id: draft.editingId, payload: toDraftPayload(draft, tree, today, draft.editingStatus === "DRAFT" ? "DRAFT" : "INACTIVE"), pricing: draft.pricing },
      {
        onSuccess: (saved) => {
          rememberSavedListing(saved.id);
          clear();
          toast.success("Saved. Pick it up again from Experiences.");
          router.push(LISTINGS);
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Couldn't save your experience. Please try again.")),
      },
    );
  };

  const categories = tree.length ? tree.map((c) => c.text) : CATEGORIES;
  const editing = Boolean(draft.editingId);
  const missing = new Map(checklistFor(draft, subsAvailable).filter((c) => !c.ok).map((c) => [c.step, c.label]));
  const steps: BuilderStep[] = STEP_LABELS.map((label, i) => {
    const n = (i + 1) as BuilderStepNumber;
    const locked = n === REVIEW_STEP && doneCount < 8;
    return {
      n,
      label,
      done: n === REVIEW_STEP ? canPublish : n === REVIEWS_STEP ? visited.has(REVIEWS_STEP) : n === BOOKING_STEP ? bookingType !== "" : done[n],
      active: n === step,
      locked,
      blocked: n > furthest,
      attention: n <= 8 && n !== step && visited.has(n) ? (missing.get(n) ?? null) : null,
      sub: locked ? "Finish the required steps" : "",
    };
  });

  return {
    header: {
      title: draft.title.trim() || (editing || editId ? "Your experience" : "Your new experience"),
      chip: editing ? "Editing" : "Draft",
      subtitle: editing ? "Your changes go live when you publish them." : "Everything you type is kept on this computer.",
      // The step nav opens the review; there's no shortcut in the header.
      actions: [],
    },
    steps,
    step,
    doneCount,
    progress: { done: steps.filter((s) => s.done).length, total: steps.length },
    sheet: { open: sheetOpen, onToggle: () => setSheetOpen((open) => !open) },
    stepBar: {
      eyebrow: `Step ${step} of ${STEP_LABELS.length}`,
      title: STEP_LABELS[step - 1],
      attention: steps[step - 1].attention,
      canPrev: step > 1,
      canNext: step < REVIEW_STEP && step < furthest,
    },
    onStep: go,
    onBack: () => go(step - 1),
    onNext: () => go(step + 1),
    nextLabel: step === BOOKING_STEP ? "Review and publish" : "Continue",
    canContinue: step < furthest,
    onSaveLater: saveLater,
    onPublish: publish,
    canPublish,
    publishing: save.isPending,
    publishBlock,
    editing,
    loadingListing: loadForEdit && !listing.isError,
    uploading,
    draft,
    options: {
      categories,
      subGroups,
      tags: TAGS,
      diets: DIETS,
      languages: LANGUAGES,
      weekDays: WEEK_DAYS,
      whenTypes: WHEN_TYPES,
      everyOptions: EVERY_OPTIONS,
      fitnessLevels: FITNESS_LEVELS,
      agePolicies: AGE_POLICIES,
      accessOptions: ACCESS_OPTIONS,
      swimChoices: SWIM_CHOICES,
      refundPolicies: REFUND_POLICIES,
    },
    onField: set,
    tip,
    onFocusField: setTip,
    categoryTip: step === CATEGORY_STEP && tipVisit === visit,
    howOften: [
      { key: "daily", label: "Every day", selected: daily, onPick: () => update((d) => ({ ...d, days: [...WEEK_DAYS], every: 1 })) },
      ...EVERY_OPTIONS.map((o) => ({
        key: String(o.value),
        label: o.label,
        selected: draft.every === o.value && !(o.value === 1 && daily),
        onPick: () =>
          update((d) => ({ ...d, every: o.value, ...(o.value === 1 && d.days.length === WEEK_DAYS.length ? { days: [] } : {}) })),
      })),
    ],
    onToggle: (key, value) =>
      update((d) => ({ ...d, [key]: d[key].includes(value) ? d[key].filter((v) => v !== value) : [...d[key], value] })),
    onPickCategory: (category) =>
      update((d) => {
        if (!d.cats.includes(category)) return { ...d, cats: [...d.cats, category] };
        const dropped = new Set(childrenOf(category));
        return { ...d, cats: d.cats.filter((c) => c !== category), subs: d.subs.filter((s) => !dropped.has(s)) };
      }),
    onListSet: (key, index, value) => update((d) => ({ ...d, [key]: d[key].map((v, i) => (i === index ? value : v)) })),
    onListAdd: (key) => update((d) => ({ ...d, [key]: [...d[key], ""] })),
    onListDel: (key, index) => update((d) => ({ ...d, [key]: d[key].filter((_, i) => i !== index) })),
    onAddPhotos: (files) => void upload(files, (urls) => update((d) => ({ ...d, photos: [...d.photos, ...urls] }))),
    onMeetPhoto: (file) => void (file && upload([file], ([url]) => set("meetPhoto", url))),
    // The photos are kept in the order guests see them, so the first is always the main photo.
    photos: orderedPhotos(draft),
    onReorderPhoto: (from, to) =>
      update((d) => {
        const photos = orderedPhotos(d);
        if (from === to || from < 0 || to < 0 || from >= photos.length || to >= photos.length) return d;
        const [moved] = photos.splice(from, 1);
        photos.splice(to, 0, moved);
        return { ...d, photos, cover: 0 };
      }),
    onDeletePhoto: (index) => update((d) => ({ ...d, photos: orderedPhotos(d).filter((_, i) => i !== index), cover: 0 })),
    booking: {
      types: BOOKING_TYPES.map((t) => ({ ...t, selected: bookingType === t.key })),
      onType: setBookingType,
    },
    cancellation: {
      notices: cancelNoticesFor(draft).map((n) => ({
        ...n,
        // No notice is picked while the listing keeps a policy our team set.
        selected: n.hours === cancelHoursOf(draft),
        onPick: () => update((d) => ({ ...d, refund: "full_refund_until", refundHours: String(n.hours) })),
      })),
      teamNote:
        draft.refund === "custom"
          ? "This listing has a cancellation policy our team set. Pick a notice below to replace it, or leave it as it is."
          : draft.refund === "non_refundable"
            ? "This listing is set to no refunds. Pick a notice below to give guests a full refund window."
            : null,
    },
    review: STEP_LABELS.slice(0, REVIEW_STEP - 1).map((label, i) => {
      const n = (i + 1) as BuilderStepNumber;
      const rows =
        n === REVIEWS_STEP
          ? [{ label: "Reviews", value: "None brought in" }]
          : n === BOOKING_STEP
            ? [{ label: "Booking type", value: BOOKING_TYPES.find((t) => t.key === bookingType)?.label ?? "Not picked" }]
            : summary[n];
      return {
        n,
        label,
        ok: n === REVIEWS_STEP ? true : n === BOOKING_STEP ? bookingType !== "" : done[n],
        optional: n === REVIEWS_STEP,
        rows,
        onEdit: () => go(n),
      };
    }),
    reviews: {
      platforms: REVIEW_PLATFORMS,
      selected: reviewPlatform,
      url: reviewUrl,
      urlPlaceholder: REVIEW_LINK_HINTS[reviewPlatform] ?? "",
      canImport: Boolean(reviewPlatform && reviewUrl.trim()),
      onSelect: (platform) => setReviewPlatform((now) => (now === platform ? "" : platform)),
      onUrl: setReviewUrl,
      // Nothing can be fetched yet, so say so rather than pretend.
      onImport: () => toast.info("Importing reviews isn't available yet, so nothing was imported."),
    },
    pricing: pricingEditor(draft, update),
    place: {
      query,
      country: draft.country,
      // A listing saved in a country we don't list (say, from Helm) keeps it in the dropdown.
      countries: COUNTRIES.some((c) => c.name === draft.country) ? COUNTRIES.map((c) => c.name) : [...COUNTRIES.map((c) => c.name), draft.country],
      onCountry: (country) => update((d) => ({ ...d, country })),
      open: placeOpen && typing && searched,
      results: results.map((r) => ({ ...r, picked: draft.locations.some((l) => l.name === placeName(r.name)) })),
      noMatch: searched && results.length === 0,
      selected: mainFirstOrder(draft.locations).map((i, n) => {
        const l = draft.locations[i];
        const main = n === 0 && isPinned(l);
        return {
          key: `${l.name}:${l.lat}:${l.lng}:${i}`,
          number: n + 1,
          name: l.name,
          pinned: isPinned(l),
          main,
          onRemove: () => update((d) => ({ ...d, locations: d.locations.filter((_, j) => j !== i) })),
          onMakeMain: !main && isPinned(l) ? () => update((d) => ({ ...d, locations: makeMain(d.locations, i) })) : null,
        };
      }),
      full: draft.locations.length >= MAX_LOCATIONS,
      maxLocations: MAX_LOCATIONS,
      suggestions: POPULAR_LOCATIONS.filter((p) => !draft.locations.some((l) => samePlace(l, p))).map((p) => ({
        key: p.name,
        name: p.name,
        onPick: () => togglePlace(p),
      })),
      needsPin: draft.locations.length > 0 && !draft.locations.some(isPinned),
      onQuery: (value) => {
        setQuery(value);
        setPlaceOpen(true);
      },
      onOpen: () => setPlaceOpen(true),
      onClose: () => setPlaceOpen(false),
      onToggle: (place) => {
        toggleSuggestion(place);
        setQuery("");
        setPlaceOpen(false);
      },
      onUseTyped: () => {
        const name = query.trim().slice(0, 120);
        if (name && draft.locations.length < MAX_LOCATIONS) update((d) => ({ ...d, locations: [...d.locations, { name, lat: null, lng: null }] }));
        setQuery("");
        setPlaceOpen(false);
      },
    },
    derived: {
      titleCount: draft.title.length,
      descWords: wordCount(draft.desc),
      hookCount: `${draft.hook.length.toLocaleString("en-US")} of ${HOOK_MAX_CHARS} characters`,
      descCount: wordCountLine(wordCount(draft.desc), DESC_MAX_WORDS),
      descError: descShortBy(wordCount(draft.desc)),
      upcoming: today ? upcomingDates(draft, new Date(`${today}T00:00:00`)) : [],
      slotSummary: slotSummary(draft),
      date: dateField("date", false),
      until: dateField("until", true),
      hours: {
        start: draft.slots[0] ?? "",
        end: endTime(draft.slots[0] ?? "", draft.dur),
        onStart: (time) =>
          update((d) => {
            const end = endTime(d.slots[0] ?? "", d.dur);
            return { ...d, slots: [time], dur: end ? hoursBetween(time, end) : d.dur };
          }),
        onEnd: (time) => update((d) => ({ ...d, dur: hoursBetween(d.slots[0] ?? "", time) })),
      },
      times: { choices: timeChoices, format: formatTime, range: (start) => timeRange(start, draft.dur) },
      price: priceBreakdown(draft),
      commissionPercent: COMMISSION_PERCENT,
      photoLabel: photoLabel(draft.photos.length),
      photoHint: photoHint(draft.photos.length),
      checklist: checklistFor(draft, subsAvailable),
      needsAge: needsAge(draft.agePolicy),
    },
  };
}
