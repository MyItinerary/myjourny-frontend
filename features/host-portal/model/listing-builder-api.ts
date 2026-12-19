import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { type Category, useInterestCategories } from "@/lib/queries/categories";

import type { GuideExperience } from "./guide-listings.types";
import type { PlacePin, PlaceSuggestion } from "./listing-draft.types";
import type { ExperiencePayload } from "./listing-payload";
import { planPricingChanges, toNewPricing } from "./listing-pricing";
import type { ApiPricing, DraftPricing } from "./listing-pricing.types";

/** The interest categories with their subcategories, for the builder's
 * pickers. `ready` once the request has finished, either way. */
export function useInterestTree(): { tree: Category[]; ready: boolean } {
  const { data, isFetched } = useInterestCategories({ tree: true });
  return { tree: data ?? [], ready: isFetched };
}

type ApiPlaceSuggestion = { place_id: string; name: string; area: string | null };
type ApiPlaceLocation = { place_id: string; latitude: number; longitude: number; city: string | null; district: string | null };

/** Places matching what the guide typed, from Google through itin. The same
 * `session` goes on the pick, so Google bills the typing and the pick as
 * one search. */
export async function searchPlaces(query: string, city: string, session: string): Promise<PlaceSuggestion[]> {
  const { data } = await apiClient.get<ApiPlaceSuggestion[]>("/geo/places/autocomplete", {
    params: { q: query, city: city || undefined, session },
  });
  return data.map((p) => ({ placeId: p.place_id, name: p.name, area: p.area ?? "" }));
}

/** The map pin of a picked place, with its city and neighbourhood when Google knows them. */
export async function fetchPlacePin(placeId: string, session: string): Promise<PlacePin> {
  const { data } = await apiClient.get<ApiPlaceLocation>(`/geo/places/${encodeURIComponent(placeId)}`, {
    params: { session },
  });
  return {
    lat: data.latitude,
    lng: data.longitude,
    ...(data.city ? { city: data.city } : {}),
    ...(data.district ? { district: data.district } : {}),
  };
}

/** Search once the guide has typed three letters; `query` is already debounced. */
export function usePlaceSearch(query: string, city: string, session: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ["places", q, city],
    queryFn: () => searchPlaces(q, city, session),
    enabled: q.length >= 3,
    staleTime: 10 * 60_000,
  });
}

type UploadSignature = { signature: string; timestamp: number; api_key: string; cloud_name: string; folder?: string };

/** Uploads a photo to Cloudinary, signed by itin, and returns its link. */
export async function uploadPhoto(file: File): Promise<string> {
  const { data: sig } = await apiClient.get<UploadSignature>("/guide/uploads/cloudinary-signature");
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.api_key);
  form.append("timestamp", String(sig.timestamp));
  form.append("signature", sig.signature);
  if (sig.folder) form.append("folder", sig.folder);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloud_name}/image/upload`, { method: "POST", body: form });
  if (!response.ok) throw new Error("Photo upload failed");
  return ((await response.json()) as { secure_url: string }).secure_url;
}

/** The listing and its pricing, for editing. */
export async function fetchListingForEdit(id: string): Promise<{ experience: GuideExperience; pricing: ApiPricing }> {
  const [{ data: experience }, { data: pricing }] = await Promise.all([
    apiClient.get<GuideExperience>(`/guide/experiences/${id}`),
    apiClient.get<ApiPricing>(`/experiences/${id}/pricing`),
  ]);
  return { experience, pricing };
}

/** Brings a saved listing's pricing in line with the draft. `PUT /experiences/{id}` takes no
 * pricing, so each ticket, add-on and discount is created, changed or removed on its own. One
 * that bookings still point at can't be deleted, so it is archived instead. */
async function savePricing(id: string, draft: DraftPricing) {
  const { data: saved } = await apiClient.get<ApiPricing>(`/experiences/${id}/pricing`);
  const createdTickets = new Map<string, string>();
  for (const change of planPricingChanges(draft, saved)) {
    const base = `/experiences/${id}/${change.part}`;
    if (change.op === "create") {
      const body = { ...change.body, ...(change.ticketKey ? { experience_price_id: createdTickets.get(change.ticketKey) ?? draft.tickets.find((t) => t.key === change.ticketKey)?.id } : {}) };
      const { data } = await apiClient.post<{ id: string }>(base, body);
      if (change.part === "prices") createdTickets.set(change.key, data.id);
    } else if (change.op === "update") {
      await apiClient.patch(`${base}/${change.id}`, change.body);
    } else {
      try {
        await apiClient.delete(`${base}/${change.id}`);
      } catch (error) {
        if ((error as { response?: { status?: number } }).response?.status !== 409 || change.part === "price-rules") throw error;
        await apiClient.patch(`${base}/${change.id}`, { is_active: false });
      }
    }
  }
}

export type SaveListing = { id: string | null; payload: ExperiencePayload; pricing: DraftPricing };

/** Publishes a new listing, or saves changes to one already in itin. */
export function useSaveListing() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload, pricing }: SaveListing): Promise<GuideExperience> => {
      if (!id) return (await apiClient.post<GuideExperience>("/experiences/", { ...payload, ...toNewPricing(pricing) })).data;
      const { data } = await apiClient.put<GuideExperience>(`/experiences/${id}`, payload);
      await savePricing(id, pricing);
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["guide", "experiences"] }),
  });
}
