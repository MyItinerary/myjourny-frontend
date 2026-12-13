import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { type Category, useInterestCategories } from "@/lib/queries/categories";

import type { GuideExperience } from "./guide-listings.types";
import type { PlaceResult } from "./listing-draft.types";
import type { ExperiencePayload } from "./listing-payload";
import { planPricingChanges, toNewPricing } from "./listing-pricing";
import type { ApiPricing, DraftPricing } from "./listing-pricing.types";

/** The interest categories with their subcategories, for the builder's
 * pickers. `ready` once the request has finished, either way. */
export function useInterestTree(): { tree: Category[]; ready: boolean } {
  const { data, isFetched } = useInterestCategories({ tree: true });
  return { tree: data ?? [], ready: isFetched };
}

type NominatimAddress = { city?: string; town?: string; village?: string; state?: string; suburb?: string; neighbourhood?: string; city_district?: string };
type NominatimResult = { name?: string; display_name: string; lat: string; lon: string; address?: NominatimAddress };

/** Places matching what the guide typed, each with its map pin. OpenStreetMap's
 * Nominatim, as helm uses: no key, and light enough for a guide typing. */
export async function searchPlaces(query: string, city: string, country = "ng"): Promise<PlaceResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  if (country) url.searchParams.set("countrycodes", country);
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("q", city ? `${query}, ${city}` : query);
  const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Place search failed");
  const results = (await response.json()) as NominatimResult[];
  return results.map((r) => {
    const [first, ...rest] = r.display_name.split(", ");
    const a = r.address ?? {};
    const city = a.city ?? a.town ?? a.village ?? a.state;
    const district = a.suburb ?? a.neighbourhood ?? a.city_district;
    return {
      name: r.name || first,
      area: rest.slice(0, 2).join(", "),
      lat: Number(r.lat),
      lng: Number(r.lon),
      ...(city ? { city } : {}),
      ...(district ? { district } : {}),
    };
  });
}

/** Search once the guide has typed three letters; `query` is already debounced. */
export function usePlaceSearch(query: string, city: string, country = "ng") {
  const q = query.trim();
  return useQuery({
    queryKey: ["places", q, city, country],
    queryFn: () => searchPlaces(q, city, country),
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
