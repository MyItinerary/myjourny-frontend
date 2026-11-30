"use client";

import { ChevronLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ComponentType, SVGProps } from "react";

import { Button } from "@/components/ui/button";
import { CheckboxPill } from "@/components/onboarding/checkbox-pill";
import { cn } from "@/lib/utils";

export interface PillOption {
  id: string;
  /** An illustration's path, or an outline icon. */
  icon: ComponentType<SVGProps<SVGSVGElement>> | string;
  label: string;
  description: string;
}

interface PillQuestionScreenProps {
  heading: string;
  subtitle: string;
  options: PillOption[];
  /** The question's illustration above the heading; a blank placeholder without one. */
  illustration?: string;
  /** Extra heading classes, e.g. a narrower width so it breaks where the design does. */
  headingClassName?: string;
  /** Caps how many pills can be selected at once (e.g. "select up to 3"). */
  maxSelected?: number;
  /** The next step: where Continue (after saving) and Skip (without saving) go. */
  continueHref: string;
  /** The footer's main button; "Submit" on the last question. */
  continueLabel?: string;
  /** Where the header's close button leaves (skips) the quiz to. */
  closeHref?: string;
  /**
   * The previous step. Steps after the first show Back here instead of Skip; the first step has
   * no previous step and shows Skip, which moves on without saving.
   */
  backHref?: string;
  /** Pill layout from lg — most screens are a 2-col grid, a couple are a single column. */
  gridClassName?: string;
  /** Called with the final selection right before navigating to continueHref. */
  onContinue?: (selected: string[]) => void;
  /**
   * Lazily reads a previously-persisted selection for this screen (e.g.
   * from preferences-store, if you came back or refreshed mid-quiz).
   * Read in an effect after mount, not during render — the server (and
   * the first client render, to match it) always renders no selection,
   * so this can't cause a hydration mismatch.
   */
  getInitialSelected?: () => string[] | undefined;
}

// Shared shell for every "Check box pills" question screen (pace, interests, who-with, budget,
// what-lights-you-up), Figma 2068:25046 onwards: a header (logo + close), the question in the
// middle (scrolling when it doesn't fit), and a footer bar with Skip and Continue. One layout at
// every width; phones get tighter padding, a smaller logo and single-column pills.
export function PillQuestionScreen({
  heading,
  subtitle,
  options,
  illustration,
  headingClassName,
  maxSelected,
  continueHref,
  continueLabel = "Continue",
  closeHref = "/",
  backHref,
  gridClassName,
  onContinue,
  getInitialSelected,
}: PillQuestionScreenProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const router = useRouter();

  useEffect(() => {
    const initial = getInitialSelected?.();
    if (initial && initial.length > 0) setSelected(initial);
    // Only ever meant to run once, right after mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleContinue() {
    onContinue?.(selected);
    router.push(continueHref);
  }

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((v) => v !== id);
      // Single-choice questions (e.g. budget) act like radio buttons: picking
      // a new option replaces the old one instead of being blocked at the cap.
      if (maxSelected === 1) return [id];
      if (maxSelected && prev.length >= maxSelected) return prev;
      return [...prev, id];
    });
  }

  const canContinue = selected.length > 0;

  return (
    <div className="flex h-dvh flex-col bg-gradient-to-b from-[rgba(244,242,238,0.87)] to-white">
      {/* Figma "Header": 95px, logo left, round close button right. */}
      <header className="flex h-16 shrink-0 items-center justify-between px-4 sm:px-8 lg:h-[95px] lg:px-[160px]">
        <Link href="/" aria-label="MyJourny home" className="shrink-0">
          <Image
            src="/logo/myjourny-logo.svg"
            alt="MyJourny"
            width={198}
            height={34}
            priority
            className="h-auto w-[140px] lg:w-[198px]"
          />
        </Link>
        <Link
          href={closeHref}
          aria-label="Close"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white transition-colors hover:bg-white/80"
        >
          <Image src="/icons/nav/close.svg" alt="" width={20} height={20} unoptimized />
        </Link>
      </header>

      <main className="flex min-h-0 flex-1 overflow-y-auto">
        {/* 54px between the question and the options on desktop (Figma 2068:25080). */}
        <div className="m-auto flex w-full max-w-[696px] flex-col gap-6 px-4 py-6 sm:px-0 lg:gap-8 xl:gap-[54px]">
          <div className="flex flex-col items-center gap-4 text-center lg:gap-[26px]">
            {illustration ? (
              <Image
                src={illustration}
                alt=""
                width={120}
                height={120}
                priority
                className="size-20 shrink-0 object-contain lg:[@media(min-height:900px)]:size-[120px]"
              />
            ) : (
              <div
                aria-hidden
                className="h-[52px] w-[58px] shrink-0 rounded-lg border border-[#f5f5f5] bg-white shadow-2xs xl:h-[68px] xl:w-[74px]"
              />
            )}
            <div className="flex flex-col items-center gap-2 lg:gap-[9px]">
              <h1
                className={cn(
                  "font-sans text-2xl font-extrabold leading-[1.2] text-balance text-[#333134] lg:text-[32px]",
                  headingClassName,
                )}
              >
                {heading}
              </h1>
              <p className="font-sans text-base leading-6 text-balance text-[#6F6B72]">{subtitle}</p>
            </div>
          </div>

          <div className={cn("flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-4", gridClassName)}>
            {options.map((option) => (
              <CheckboxPill
                key={option.id}
                icon={option.icon}
                label={option.label}
                description={option.description}
                selected={selected.includes(option.id)}
                onClick={() => toggle(option.id)}
              />
            ))}
          </div>
        </div>
      </main>

      {/* Figma "_PS · Footer bar": 80px, white. Skip (first step) or Back on the left, Continue on the right. */}
      <footer className="flex h-20 shrink-0 items-center justify-between border-t border-[#EEECEA] bg-white px-4 pb-[env(safe-area-inset-bottom)] sm:px-8 lg:px-[172px]">
        <Button
          variant="ghost"
          size="cta"
          className="w-[118px] text-[#2C0101] hover:bg-[#2C0101]/5"
          render={<Link href={backHref ?? continueHref} />}
        >
          {backHref ? (
            <>
              <ChevronLeft aria-hidden className="size-5" />
              Back
            </>
          ) : (
            "Skip"
          )}
        </Button>
        <Button
          size="cta"
          disabled={!canContinue}
          onClick={handleContinue}
          className="w-[118px] bg-[#2C0101] text-white hover:bg-[#2C0101]/90 disabled:bg-[#E0E0E0] disabled:text-[#BDBDBD] disabled:opacity-100"
        >
          {continueLabel}
        </Button>
      </footer>
    </div>
  );
}
