"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { nextPath } from "./next-path";
import { getTokens } from "./session-store";

/** Sends someone who is already signed in away from the sign-in screens, to `?next=` if given.
 *
 * It reads the same stored sign-in as the rest of the app. A separate cookie used to decide this,
 * and could outlive the sign-in: the app showed the person as signed out while /login sent them
 * to the home page, so they could never sign back in. */
export function RedirectSignedIn() {
  const router = useRouter();
  useEffect(() => {
    // Only on arrival: signing in on one of these pages navigates by itself.
    if (getTokens().accessToken) router.replace(nextPath());
  }, [router]);
  return null;
}
