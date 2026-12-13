import { useCallback, useEffect, useSyncExternalStore } from "react";

import { blankDraft } from "./listing-draft";
import { pricingFromLegacy } from "./listing-pricing";
import type { ListingDraft } from "./listing-draft.types";
import { SAMPLE_DRAFT } from "./sample-listing-draft";

const KEY = "myjourny:host-listing-draft";
const listeners = new Set<() => void>();
const SERVER_DRAFT = blankDraft();

// A saved experience just opened and not changed yet. Kept in memory only, so the next visit fetches it afresh.
let opened: ListingDraft | null = null;
const cache = new Map<string, { raw: string; draft: ListingDraft }>();
// Writes the browser refused: these are newer than what's stored, so reads keep them until a write succeeds again.
const memoryOnly = new Map<string, ListingDraft>();

/** The new experience has one slot, and each saved experience being edited has its own, so neither overwrites another. */
const keyFor = (id: string | null) => (id ? `${KEY}:${id}` : KEY);

/** A draft saved before a host could pick more than one category held `cat` and `sub`, and
 * before more than one location, `landmark`, `lat` and `lng`. */
type StoredDraft = Partial<ListingDraft> & {
  cat?: string;
  sub?: string;
  landmark?: string;
  lat?: number | null;
  lng?: number | null;
  /** Before tickets, add-ons and discounts: a per-person price and a private group price. */
  price?: string;
  priv?: string;
  /** Left from when a template's steps had to be ticked. */
  template?: unknown;
  prefilled?: unknown;
  checked?: unknown;
};

/** A saved draft, filled out to the current shape. */
export function fromStored({ cat, sub, landmark, lat, lng, price, priv, ...stored }: StoredDraft): ListingDraft {
  const saved: Partial<ListingDraft> & Record<string, unknown> = { ...stored };
  delete saved.template;
  delete saved.prefilled;
  delete saved.checked;
  return {
    ...blankDraft(),
    ...(cat ? { cats: [cat], subs: sub ? [sub] : [] } : {}),
    ...(!stored.pricing && (price || priv) ? { pricing: pricingFromLegacy(price ?? "", priv ?? "") } : {}),
    ...(landmark ? { locations: [{ name: landmark, lat: lat ?? null, lng: lng ?? null }] } : {}),
    ...saved,
  };
}

/** Edits used to share the new experience's slot. Moves one left there to its own. */
function moveOldEdit() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const { editingId } = JSON.parse(raw) as StoredDraft;
    if (!editingId) return;
    window.localStorage.setItem(keyFor(editingId), raw);
    window.localStorage.removeItem(KEY);
  } catch {
    // Blocked, full or damaged: leave it where it is.
  }
}

/** A slot's draft, the same object until the stored text changes (React needs that). */
function read(id: string | null): ListingDraft {
  moveOldEdit();
  const key = keyFor(id);
  const kept = memoryOnly.get(key);
  if (kept) return kept;
  const empty = id && opened?.editingId === id ? opened : SERVER_DRAFT;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return empty;
  }
  if (!raw) return empty;
  const cached = cache.get(key);
  if (cached?.raw === raw) return cached.draft;
  let draft = SERVER_DRAFT;
  try {
    draft = fromStored(JSON.parse(raw) as StoredDraft);
  } catch {
    // Damaged: start again.
  }
  cache.set(key, { raw, draft });
  return draft;
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
};

const notify = () => listeners.forEach((listener) => listener());

function write(id: string | null, draft: ListingDraft | null) {
  const key = keyFor(id);
  if (id && opened?.editingId === id) opened = null;
  try {
    if (draft) window.localStorage.setItem(key, JSON.stringify(draft));
    else window.localStorage.removeItem(key);
    memoryOnly.delete(key);
  } catch {
    // Storage blocked or full: keep it in memory so the form still works this visit.
    memoryOnly.set(key, draft ?? SERVER_DRAFT);
  }
  notify();
}

/** The listing being built, or the edits to saved experience `id`. Kept on this computer after every change,
 * so closing the tab loses nothing. `load` shows a saved experience without keeping it until it's changed. */
export function useListingDraft(id: string | null = null) {
  const draft = useSyncExternalStore(subscribe, () => read(id), () => SERVER_DRAFT);
  const update = useCallback((change: (current: ListingDraft) => ListingDraft) => write(id, change(read(id))), [id]);
  const load = useCallback((saved: ListingDraft) => {
    opened = saved;
    notify();
  }, []);
  const clear = useCallback(() => write(id, null), [id]);
  useEffect(
    () => () => {
      if (id && opened?.editingId === id) opened = null;
    },
    [id],
  );
  return { draft, update, load, clear };
}

// The design's sample experience, for the "Filled" preview. Kept in memory
// only, so trying things on it never touches the host's own saved draft.
const sampleListeners = new Set<() => void>();
let sampleDraft: ListingDraft = SAMPLE_DRAFT;
const subscribeSample = (onChange: () => void) => {
  sampleListeners.add(onChange);
  return () => {
    sampleListeners.delete(onChange);
  };
};
const readSample = () => sampleDraft;
function writeSample(draft: ListingDraft | null) {
  sampleDraft = draft ?? SAMPLE_DRAFT;
  sampleListeners.forEach((listener) => listener());
}

/** The sample experience, with the same shape as `useListingDraft`. Clearing puts the sample back. */
export function useSampleDraft() {
  const draft = useSyncExternalStore(subscribeSample, readSample, readSample);
  const update = useCallback((change: (current: ListingDraft) => ListingDraft) => writeSample(change(sampleDraft)), []);
  const load = useCallback((saved: ListingDraft) => writeSample(saved), []);
  const clear = useCallback(() => writeSample(null), []);
  return { draft, update, load, clear };
}
