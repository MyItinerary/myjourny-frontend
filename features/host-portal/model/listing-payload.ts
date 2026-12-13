import type { Category } from "@/lib/queries/categories";

import type { ExperienceLocationDto, GuideExperience } from "./guide-listings.types";
import { ACCESS_OPTIONS, AGE_POLICIES, blankDraft, FITNESS_LEVELS, isChoice, mainPin, needsAge, REFUND_POLICIES } from "./listing-draft";
import type { ListingDraft } from "./listing-draft.types";
import { locationsFromExperience, locationsPayload } from "./listing-locations";

/** What itin's `POST /experiences/` and `PUT /experiences/{id}` take from the builder. */
export type ExperiencePayload = {
  title: string;
  status: "ACTIVE" | "INACTIVE" | "DRAFT";
  headline: string | null;
  description: string | null;
  city: string | null;
  country: string;
  currency: string;
  latitude: number | null;
  longitude: number | null;
  duration_minutes: number | null;
  group_size_min: number | null;
  group_size_max: number | null;
  interest_tags: string[];
  schedule_type: "one_off" | "recurring" | null;
  event_start_date: string | null;
  recurrence_type: "weekly" | null;
  recurrence_interval: number | null;
  recurrence_days: string[] | null;
  recurrence_start_date: string | null;
  recurrence_end_type: "never" | "on_date" | null;
  recurrence_end_date: string | null;
  start_times: string[] | null;
  cover_image_url: string | null;
  images: string[];
  meeting_landmark: string | null;
  meeting_instructions: string | null;
  meeting_photo_url: string | null;
  /** Every place the experience goes, main meeting point first. */
  locations: ExperienceLocationDto[];
  whats_included: string[];
  whats_not_included: string[];
  what_to_bring_items: string[];
  fitness_level: string | null;
  age_policy: string | null;
  min_age: number | null;
  accessibility: string | null;
  accessibility_note: string | null;
  weather_dependent: boolean;
  languages: string[];
  pickup_available: boolean;
  pickup_note: string | null;
  refund_policy: string | null;
  free_cancellation_hours: number | null;
  area: string | null;
  tags: string[];
  swim_requirement: string | null;
  dietary_options: string[];
  what_to_wear_items: string[];
  host_note: string | null;
};

/** The builder's two ticket prices, as itin stores them. */
export type ListingPrices = { price: number | null; privatePrice: number | null };

const lines = (list: string[], max: number) =>
  list
    .map((line) => line.trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, max);
const number = (value: string) => (value.trim() && Number.isFinite(Number(value)) ? Number(value) : null);
const text = (value: string, max?: number) => value.trim().slice(0, max) || null;

/** The interest category slug for a name the builder shows, then its subcategory's. */
/** itin's slugs for the categories picked, each followed by the subcategories picked under it. */
export function interestTags(tree: Category[], categories: string[], subcategories: string[]): string[] {
  return categories.flatMap((name) => {
    const parent = tree.find((c) => c.text === name);
    if (!parent) return [];
    const children = (parent.children ?? []).filter((c) => subcategories.includes(c.text));
    return [parent.slug, ...children.map((c) => c.slug)];
  });
}

/** The category and subcategory names behind itin's slugs. A subcategory brings its category with it. */
export function namesFromTags(tree: Category[], tags: string[]): { cats: string[]; subs: string[] } {
  const cats: string[] = [];
  const subs: string[] = [];
  const addCat = (name: string) => cats.includes(name) || cats.push(name);
  for (const slug of tags) {
    const parent = tree.find((c) => c.slug === slug);
    if (parent) {
      addCat(parent.text);
      continue;
    }
    for (const c of tree) {
      const child = c.children?.find((ch) => ch.slug === slug);
      if (child) {
        addCat(c.text);
        if (!subs.includes(child.text)) subs.push(child.text);
        break;
      }
    }
  }
  return { cats, subs };
}

/** Photos in the order guests swipe through, cover first. */
export function orderedPhotos(d: Pick<ListingDraft, "photos" | "cover">): string[] {
  const cover = d.photos[d.cover];
  return cover ? [cover, ...d.photos.filter((_, i) => i !== d.cover)] : d.photos;
}

/** The listing itin stores for this draft. `today` (YYYY-MM-DD) starts a repeating schedule. */
export function toExperiencePayload(d: ListingDraft, tree: Category[], today: string): ExperiencePayload {
  const slots = lines(d.slots, 24);
  const once = d.whenType === "once";
  const recurring = d.whenType === "recurring";
  const photos = orderedPhotos(d);
  const hours = number(d.dur);
  const age = isChoice(AGE_POLICIES, d.agePolicy) ? d.agePolicy : null;
  // A draft with no refund setting follows our policy: a full refund up to 24 hours before.
  const refund = d.refund === "custom" || isChoice(REFUND_POLICIES, d.refund) ? d.refund : "full_refund_until";
  const locations = locationsPayload(d.locations);
  return {
    title: d.title.trim(),
    status: "ACTIVE",
    headline: text(d.hook),
    description: text(d.desc),
    city: text(d.city),
    country: d.country || "Nigeria",
    currency: d.currency || "NGN",
    latitude: mainPin(d)?.lat ?? null,
    longitude: mainPin(d)?.lng ?? null,
    duration_minutes: hours ? Math.round(hours * 60) : null,
    group_size_min: number(d.minG),
    group_size_max: number(d.maxG),
    interest_tags: interestTags(tree, d.cats, d.subs),
    schedule_type: once ? "one_off" : recurring ? "recurring" : null,
    event_start_date: once ? d.date || null : null,
    recurrence_type: recurring ? "weekly" : null,
    recurrence_interval: recurring ? d.every || 1 : null,
    recurrence_days: recurring ? d.days.map((day) => day.toLowerCase()) : null,
    recurrence_start_date: recurring ? today : null,
    recurrence_end_type: recurring ? (d.until ? "on_date" : "never") : null,
    recurrence_end_date: recurring ? d.until || null : null,
    start_times: once || recurring ? slots : null,
    cover_image_url: photos[0] ?? null,
    images: photos,
    // The one line older apps (and Helm) read: every location, by name, main meeting point first.
    meeting_landmark: text(locations.map((l) => l.name).join(", "), 120),
    meeting_instructions: text(d.cue, 1000),
    meeting_photo_url: text(d.meetPhoto),
    locations,
    whats_included: lines(d.inc, 10),
    whats_not_included: lines(d.exc, 10),
    what_to_bring_items: lines(d.bring, 15),
    fitness_level: isChoice(FITNESS_LEVELS, d.fitness) ? d.fitness : null,
    age_policy: age,
    min_age: age && needsAge(age) ? number(d.ageMin) : null,
    accessibility: isChoice(ACCESS_OPTIONS, d.access) ? d.access : null,
    accessibility_note: text(d.accessNote, 100),
    weather_dependent: d.weather,
    languages: d.languages,
    // itin refuses pickup without a note, so an unfinished draft saves with pickup off.
    pickup_available: d.pickup && Boolean(d.pickupNote.trim()),
    pickup_note: d.pickup ? text(d.pickupNote, 100) : null,
    refund_policy: refund,
    free_cancellation_hours: refund === "full_refund_until" ? (number(d.refundHours) ?? 24) : null,
    area: text(d.area, 120),
    tags: d.tags.slice(0, 12),
    swim_requirement: text(d.swim, 100),
    dietary_options: d.diet.slice(0, 10),
    what_to_wear_items: lines(d.wear, 10),
    host_note: text(d.quote, 140),
  };
}

/** The listing saved for later: not live (INACTIVE, or DRAFT for one itin already keeps as a
 * draft), and a schedule only once it is whole, since itin refuses half a schedule. Travellers
 * don't see it until the host publishes it. */
export function toDraftPayload(d: ListingDraft, tree: Category[], today: string, status: "INACTIVE" | "DRAFT" = "INACTIVE"): ExperiencePayload {
  const payload: ExperiencePayload = { ...toExperiencePayload(d, tree, today), status };
  const times = payload.start_times?.length ?? 0;
  const whole =
    payload.schedule_type === "one_off"
      ? Boolean(payload.event_start_date) && times > 0
      : payload.schedule_type === "recurring"
        ? Boolean(payload.recurrence_days?.length) && times > 0 && !(payload.recurrence_end_type === "on_date" && !payload.recurrence_end_date)
        : true;
  if (whole) return payload;
  return {
    ...payload,
    schedule_type: null,
    event_start_date: null,
    recurrence_type: null,
    recurrence_interval: null,
    recurrence_days: null,
    recurrence_start_date: null,
    recurrence_end_type: null,
    recurrence_end_date: null,
    start_times: null,
  };
}

/** The adult ticket price, or null when the host hasn't set one yet. */
export const draftPrice = (d: Pick<ListingDraft, "price">): number | null => {
  const value = d.price.trim();
  return value && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
};

/** The private group price, or null when the host left it blank. */
export const privatePrice = (d: Pick<ListingDraft, "priv">) => (Number(d.priv) > 0 ? Number(d.priv) : null);

const DAY_LABEL: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
const orBlank = (list: string[] | null | undefined) => (list?.length ? list : [""]);
const asText = (value: number | null | undefined) => (value == null ? "" : String(value));

/** A draft for editing one of the guide's listings, with its ticket prices. */
export function draftFromExperience(exp: GuideExperience, tree: Category[], prices: ListingPrices): ListingDraft {
  const { cats, subs } = namesFromTags(tree, exp.interest_tags ?? []);
  const photos = exp.images?.length ? exp.images : exp.cover_image_url ? [exp.cover_image_url] : [];
  const whenType = exp.schedule_type === "one_off" ? "once" : exp.schedule_type === "recurring" ? "recurring" : "request";
  return {
    ...blankDraft(),
    editingId: exp.id,
    editingStatus: exp.status,
    title: exp.title,
    hook: exp.headline ?? "",
    desc: exp.description ?? "",
    cats,
    subs,
    country: exp.country ?? "Nigeria",
    currency: exp.currency ?? "NGN",
    city: exp.city ?? "Lagos",
    area: exp.area ?? "",
    locations: locationsFromExperience(exp),
    cue: exp.meeting_instructions ?? "",
    meetPhoto: exp.meeting_photo_url ?? "",
    whenType,
    date: exp.event_start_date ?? "",
    days: (exp.recurrence_days ?? []).map((day) => DAY_LABEL[day] ?? day),
    every: exp.recurrence_interval ?? 1,
    until: exp.recurrence_end_date ?? "",
    slots: (exp.start_times ?? []).map((t) => t.slice(0, 5)),
    dur: exp.duration_minutes ? String(exp.duration_minutes / 60) : "",
    minG: asText(exp.group_size_min),
    maxG: asText(exp.group_size_max),
    price: asText(prices.price),
    priv: asText(prices.privatePrice),
    inc: orBlank(exp.whats_included),
    exc: orBlank(exp.whats_not_included),
    bring: orBlank(exp.what_to_bring_items),
    fitness: isChoice(FITNESS_LEVELS, exp.fitness_level ?? "") ? (exp.fitness_level as ListingDraft["fitness"]) : "",
    agePolicy: isChoice(AGE_POLICIES, exp.age_policy ?? "") ? (exp.age_policy as ListingDraft["agePolicy"]) : "",
    ageMin: asText(exp.min_age),
    access: isChoice(ACCESS_OPTIONS, exp.accessibility ?? "") ? (exp.accessibility as ListingDraft["access"]) : "",
    accessNote: exp.accessibility_note ?? "",
    refund: isChoice(REFUND_POLICIES, exp.refund_policy ?? "") || exp.refund_policy === "custom" ? (exp.refund_policy as ListingDraft["refund"]) : "",
    refundHours: asText(exp.free_cancellation_hours),
    weather: Boolean(exp.weather_dependent),
    languages: exp.languages ?? [],
    pickup: Boolean(exp.pickup_available),
    pickupNote: exp.pickup_note ?? "",
    tags: exp.tags ?? [],
    swim: exp.swim_requirement ?? "",
    diet: exp.dietary_options ?? [],
    wear: orBlank(exp.what_to_wear_items),
    quote: exp.host_note ?? "",
    photos,
    cover: 0,
  };
}
