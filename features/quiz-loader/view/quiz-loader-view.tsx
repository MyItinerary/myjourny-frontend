import { cn } from "@/lib/utils";

import styles from "./quiz-loader.module.css";

const LAYERS = "/images/onboarding/loader";

/**
 * The end-of-quiz loader: a radio whose knob turns, slider sweeps and heart beats, over
 * "Finding things you'll love…". Announced politely to screen readers; the artwork is decorative.
 */
export function QuizLoaderView({
  title = "Finding things you'll love",
  text = "Hang tight while we do our thing.",
  progress,
  className,
}: {
  title?: string;
  text?: string;
  /** 0–100. A progress bar shows under the words once this is set (when loading runs long). */
  progress?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={cn("text-center", className)}>
      <div aria-hidden className={styles.stage}>
        {/* Plain <img>s: absolutely positioned layers sized in % of the stage, not next/image boxes. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={cn(styles.layer, styles.box)} src={`${LAYERS}/loader-box.webp`} alt="" width={900} height={900} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={cn(styles.layer, styles.heart)} src={`${LAYERS}/loader-heart.webp`} alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={cn(styles.layer, styles.slider)} src={`${LAYERS}/loader-slider.webp`} alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={cn(styles.layer, styles.knob)} src={`${LAYERS}/loader-knob.webp`} alt="" />
      </div>
      <h1 className="mt-7 mb-2 font-sans text-[26px] leading-[1.25] font-bold text-[#333134]">
        {title}
        <span aria-hidden>
          <span className={styles.dot}>.</span>
          <span className={styles.dot}>.</span>
          <span className={styles.dot}>.</span>
        </span>
      </h1>
      <p className="font-sans text-base leading-6 text-[#6B6865]">{text}</p>
      {progress !== undefined && (
        <div
          role="progressbar"
          aria-label="Loading"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          className="mx-auto mt-6 h-1.5 w-[min(240px,60vw)] overflow-hidden rounded-full bg-[#EEECEA]"
        >
          <div
            className="h-full rounded-full bg-[#F5032D] transition-[width] duration-500 ease-out"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
    </div>
  );
}
