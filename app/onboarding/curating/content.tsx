"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { OnboardingLogo } from "@/components/onboarding/onboarding-logo";
import { QuizLoaderView } from "@/features/quiz-loader";
import { takeQuizReturn } from "@/features/taste-quiz-cta";
import { clearPreferences, getPreferences } from "@/lib/onboarding/preferences-store";
import { useUpdateProfile } from "@/lib/queries/profile";

// Figma: "Desktop - 13" (2068:25490) / "Interstitial" (2068:25907), with the animated quiz loader
// (features/quiz-loader) in place of the static illustration.
// How long the loader shows when the save is quick: two full turns of its dial (2.6s each), long
// enough to notice the animation without dragging. After this, a progress bar appears.
const MIN_VISIBLE_MS = 5200;
// A save that never answers mustn't strand them on the loader: home after this, saved or not.
const GIVE_UP_MS = 15_000;

export function CuratingContent() {
  const router = useRouter();
  const updateProfile = useUpdateProfile();
  const hasFlushed = useRef(false);
  // Undefined until the save outlasts MIN_VISIBLE_MS; then 0–100 for the progress bar.
  const [progress, setProgress] = useState<number>();

  useEffect(() => {
    // StrictMode/fast-refresh can mount this twice — only flush once.
    if (hasFlushed.current) return;
    hasFlushed.current = true;
    // A results page that sent them to the quiz gets them back, filters and all; otherwise home.
    const next = takeQuizReturn() ?? "/";

    const startedAt = Date.now();
    let done = false;
    // Keep "Hang tight while we do our thing" true even on a fast connection: wait for whichever is
    // longer, the save or MIN_VISIBLE_MS, then go home, where their picks shape what they see.
    // There's no button: the screen just loads and moves on. (Started before the slow timer below, so
    // at the same instant a quick save wins and the bar never flashes.)
    const minVisibleTime = new Promise<void>((resolve) => setTimeout(resolve, MIN_VISIBLE_MS));
    const giveUp = new Promise<void>((resolve) => setTimeout(resolve, GIVE_UP_MS));

    let ticker: ReturnType<typeof setInterval> | undefined;
    // Running long: show the bar and creep it towards 95% over the time left before GIVE_UP_MS.
    const slowTimer = setTimeout(() => {
      if (done) return;
      setProgress(0);
      ticker = setInterval(() => {
        const elapsed = Date.now() - startedAt - MIN_VISIBLE_MS;
        setProgress(Math.min(95, (elapsed / (GIVE_UP_MS - MIN_VISIBLE_MS)) * 95));
      }, 200);
    }, MIN_VISIBLE_MS);

    const { energyLevel, interests, socialStyle, budgetRange, tripIntent } = getPreferences();
    // Awaits the mutation's own promise rather than mutate()'s per-call callbacks, which don't fire if
    // the observer has gone (a remount), so moving on never depends on them.
    const save = updateProfile
      .mutateAsync({
        energy_level: energyLevel,
        interests,
        social_style: socialStyle,
        budget_range: budgetRange,
        trip_intent: tripIntent,
        completed: true,
      })
      .then(() => clearPreferences())
      // Still moves on into the app if this save failed — it's a background
      // sync, not a form gate.
      .catch(() => {
        toast.error("Couldn't save your preferences. You can update them later.");
      });

    Promise.race([Promise.all([save, minVisibleTime]), giveUp]).then(() => {
      done = true;
      clearTimeout(slowTimer);
      clearInterval(ticker);
      // No bar showing (the save was quick): straight home.
      if (ticker === undefined) return router.replace(next);
      // Let a showing bar visibly finish before leaving.
      setProgress(100);
      setTimeout(() => router.replace(next), 400);
    });
    // Runs once on mount by design — getPreferences()/updateProfile aren't
    // meant to re-trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative flex min-h-dvh flex-col items-center bg-gradient-to-b from-[rgba(244,242,238,0.87)] to-white px-6 py-16">
      <OnboardingLogo className="lg:absolute lg:top-[86px] lg:left-1/2 lg:w-[211px] lg:-translate-x-1/2" />

      <div className="flex flex-1 flex-col items-center justify-center">
        <QuizLoaderView progress={progress} />
      </div>
    </div>
  );
}
