import { useSession } from "@/lib/auth/session-store";

import { useHostBookings } from "./bookings-data";
import { useHostEarnings } from "./earnings-data";
import { useHostAccess } from "./host-access";
import { buildHostHome } from "./home-builder";
import type { HostHomeState } from "./home.types";
import { isSample, useHostListings } from "./listings-data";
import { SAMPLE_HOME } from "./sample-home";

/** What the host's Home shows. A host with anything listed, or any booking, gets the full Home built from their
 * own listings, bookings and earnings; only a host with nothing yet sees the new-host Home. While those are
 * still loading (or failed to) it says so, rather than showing the new-host Home to someone who has listings.
 *
 * `?preview=full` shows the design's sample host while the design is reviewed. That's off in production builds. */
export function useHostHome(preview: string | null, today: string | null): { state: HostHomeState; firstName: string | null } {
  const { user } = useSession();
  const access = useHostAccess();
  const sample = isSample(preview);
  const listings = useHostListings(preview);
  const bookings = useHostBookings(preview, today);
  const guide = !sample && (access === "approved" || access === "pending" || access === "rejected");
  const earnings = useHostEarnings(guide);

  const first = user?.fullName?.trim().split(/\s+/)[0] ?? null;

  if (sample) return { state: { kind: "full", data: SAMPLE_HOME }, firstName: first };
  if (access === "checking" || !today || listings.loading || bookings.loading) return { state: { kind: "loading" }, firstName: first };
  if (listings.failed) return { state: { kind: "loading", failed: true }, firstName: first };
  if (listings.listings.length === 0 && bookings.bookings.length === 0) return { state: { kind: "empty" }, firstName: first };

  return {
    state: { kind: "full", data: buildHostHome({ listings: listings.listings, bookings: bookings.bookings, earnings: earnings.data, today }) },
    firstName: first,
  };
}
