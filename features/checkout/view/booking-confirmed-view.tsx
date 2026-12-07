"use client";

import { ChevronDown } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { OnboardingLogo } from "@/components/onboarding/onboarding-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { BookingConfirmation } from "../model/booking-confirmation.types";

function Card({
  confirmation,
  className,
}: {
  confirmation: BookingConfirmation;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-[17px] rounded-[17px] border border-[#E6E6E6] bg-white p-6",
        className,
      )}
    >
      <div className="relative h-[200px] w-full overflow-hidden rounded-3xl bg-muted lg:h-[309px]">
        {confirmation.imageUrl && (
          <Image
            src={confirmation.imageUrl}
            alt=""
            fill
            sizes="503px"
            unoptimized
            className="object-cover"
          />
        )}
      </div>
      <div className="flex flex-col gap-[18px] font-sans">
        <div className="flex flex-col gap-1.5">
          <p className="text-2xl font-medium leading-[39px] text-[#333134]">
            {confirmation.title}
          </p>
          <p className="text-[23px] leading-[35px] text-[#6F6B72]">
            {confirmation.dateLabel}
          </p>
        </div>
        <div>
          <p className="text-[23px] leading-[35px] text-[#6F6B72]">
            {confirmation.guestsLabel}
          </p>
          {confirmation.totalHeadline && (
            <p className="text-[32px] font-medium leading-[44px] text-[#333134]">
              {confirmation.totalHeadline}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const CONFIRMED = {
  heading: "You’re going!",
  body: "We hope you have a great time! We’ve sent you a confirmation mail for this booking",
};

// Figma "Desktop - 11" (2188:4888) / "Desktop - 12": shown once the payment is confirmed,
// and, with its own words, while it is still being confirmed. A confirmed booking gets the
// check illustration (2781:42726) above the heading. On a phone (2188:2839) the words sit
// centred and the booking sits in a bar at the bottom.
export function BookingConfirmedView({
  confirmation,
  heading = CONFIRMED.heading,
  body = CONFIRMED.body,
  confirmed = true,
  bookingHref,
}: {
  /** Null when the booking couldn't be loaded: the words alone, with a way home. */
  confirmation: BookingConfirmation | null;
  /** With no booking loaded, still offer View booking here (it asks them to sign in if they need to). */
  bookingHref?: string;
  heading?: string;
  body?: string;
  /** False while the payment is still being confirmed: no calendar link yet. */
  confirmed?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-gradient-to-b from-[rgba(244,242,238,0.87)] to-white pb-36 lg:pb-0">
      <div className="flex justify-center pt-10 lg:pt-[86px]">
        <OnboardingLogo />
      </div>

      <div className="mx-auto mt-10 flex w-full max-w-[1000px] flex-col gap-10 px-6 lg:mt-[79px] lg:flex-row lg:items-start lg:justify-center lg:gap-[62px] lg:px-0">
        {confirmation && (
          <Card
            confirmation={confirmation}
            className="hidden w-[503px] shrink-0 lg:flex"
          />
        )}

        <div className="flex flex-col items-center gap-6 text-center lg:w-[428px] lg:items-start lg:pt-0 lg:text-left">
          {confirmed && (
            <Image src="/images/checkout/booking-confirmed.png" alt="" width={78} height={78} className="size-[78px]" priority />
          )}
          <div className="flex flex-col gap-4">
            <h1 className="font-sans text-[32px] font-extrabold leading-[1.2] text-[#333134] lg:text-5xl">
              {heading}
            </h1>
            <p className="font-sans text-base leading-6 text-[#6F6B72] lg:text-xl lg:leading-[30px]">
              {body}
            </p>
          </div>
          <div className="flex w-full gap-4">
            {confirmation ? (
              <Button
                size="cta"
                className="flex-1"
                render={<Link href={confirmation.viewHref} />}
              >
                View booking
              </Button>
            ) : bookingHref ? (
              <Button size="cta" className="flex-1" render={<Link href={bookingHref} />}>
                View booking
              </Button>
            ) : (
              <Button size="cta" className="flex-1" render={<Link href="/" />}>
                Back to home
              </Button>
            )}
            {(confirmation ? !confirmed : !!bookingHref) && (
              <Button
                size="cta"
                variant="outline"
                className="flex-1 border-[#2C0101] bg-transparent text-[#2C0101] hover:bg-[#2C0101]/5"
                render={<Link href="/" />}
              >
                Back to home
              </Button>
            )}
            {confirmation && confirmed && confirmation.calendarHref && (
              <Button
                size="cta"
                variant="outline"
                className="flex-1 border-[#2C0101] bg-transparent text-[#2C0101] hover:bg-[#2C0101]/5"
                render={
                  <a
                    href={confirmation.calendarHref}
                    target="_blank"
                    rel="noreferrer"
                  />
                }
              >
                Add to calendar
              </Button>
            )}
          </div>
        </div>
      </div>

      {confirmation && (
        <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden">
          {open && (
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="fixed inset-0 -z-10 bg-black/40"
            />
          )}
          <div className="max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-[#E6E6E6] bg-white pb-[env(safe-area-inset-bottom)]">
            {open && (
              <Card confirmation={confirmation} className="m-4 border-0 p-0" />
            )}
            <div className="flex items-center gap-4 p-4">
              <div className="relative size-[89px] shrink-0 overflow-hidden rounded-[13px] bg-muted">
                {confirmation.imageUrl && (
                  <Image
                    src={confirmation.imageUrl}
                    alt=""
                    fill
                    sizes="89px"
                    unoptimized
                    className="object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1 font-sans">
                <p className="text-sm font-medium leading-[21px] text-[#00100C]">
                  {confirmation.guestsLabel}
                </p>
                {confirmation.totalLabel && (
                  <p className="text-2xl font-medium leading-9 text-[#333134]">
                    {confirmation.totalLabel}
                    {confirmation.totalLabel !== "Free" && (
                      <span className="ml-1.5 text-sm font-normal leading-[22px] text-[#6F6B72]">total</span>
                    )}
                  </p>
                )}
                <p className="text-sm leading-[22px] text-[#6F6B72]">
                  {confirmation.dateLabel}
                </p>
              </div>
              <button
                type="button"
                aria-expanded={open}
                aria-label={open ? "Hide booking" : "Show booking"}
                onClick={() => setOpen((v) => !v)}
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#F4F2EE]"
              >
                <ChevronDown
                  className={cn(
                    "size-5 text-[#6F6B72] transition-transform",
                    !open && "rotate-180",
                  )}
                />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
