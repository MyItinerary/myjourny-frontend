import Image from "next/image";

import { cn } from "@/lib/utils";

const ART = "/images/become-a-guide/value-props";

type ValueProp = {
  title: string;
  body: React.ReactNode;
  art: string;
  badge: string;
  /** The red badge (No paid placement) stands out; the others are pale blue. */
  badgeTone: "blue" | "red";
  /** Tilt and shape of the card and its badge, as laid out in the design. */
  cardClassName: string;
  badgeClassName: string;
};

const VALUE_PROPS: ValueProp[] = [
  {
    title: "One clear fee",
    body: "We take 15%. Guests pay the payment fee when they book, and you only pay the bank transfer fee on your payout.",
    art: `${ART}/one-clear-fee.png`,
    badge: "You keep 85%",
    badgeTone: "blue",
    cardClassName: "h-[244.7px] -rotate-4",
    badgeClassName: "-top-2 -left-3 -rotate-12",
  },
  {
    title: "24h payout",
    body: (
      <>
        Get paid 24 hours after your experience ends. <span className="text-[#F5032D]">Terms apply.</span>
      </>
    ),
    art: `${ART}/payout-24h.png`,
    badge: "Paid in 24h",
    badgeTone: "blue",
    cardClassName: "h-[280px] rotate-3",
    badgeClassName: "top-3 -left-3 -rotate-[13deg]",
  },
  {
    title: "Nothing hidden",
    body: "Listing is always free. Sponsored spots are clearly labelled and never change how you rank.",
    art: `${ART}/nothing-hidden.png`,
    badge: "No paid placement",
    badgeTone: "red",
    cardClassName: "h-[280px] -rotate-3",
    badgeClassName: "-top-3 -right-4 rotate-6",
  },
];

// Figma 2803:79207: three tilted sand cards, each with its illustration and a sticker badge,
// over a short title and line on the dark band.
export function ValuePropsSection() {
  return (
    <section className="w-full bg-[#2C0101] py-20 text-white sm:py-28">
      <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-8">
        <h2 className="mx-auto max-w-[797px] text-center font-sans text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[60px] lg:leading-[66px]">
          Keep 85% of every booking.
          <br />
          Get paid the next day.
        </h2>

        <ul className="mt-16 grid grid-cols-1 items-start justify-items-center gap-12 sm:mt-24 md:grid-cols-3 md:gap-8">
          {VALUE_PROPS.map((prop) => (
            <li key={prop.title} className="flex flex-col items-center">
              <div className="flex h-[300px] items-center">
                <div
                  className={cn(
                    "relative flex w-[280px] items-center justify-center rounded-[28px] bg-[#F3F1EE] shadow-[0_14px_15px_rgba(0,0,0,0.35)]",
                    prop.cardClassName,
                  )}
                >
                  <Image src={prop.art} alt="" width={190} height={190} className="size-[190px] object-contain" />
                  <span
                    className={cn(
                      "absolute rounded-[14px] px-3.5 py-2 font-sans text-[15px] font-extrabold whitespace-nowrap shadow-[0_6px_8px_rgba(0,0,0,0.3)]",
                      prop.badgeTone === "red" ? "bg-[#F5032D] text-white" : "bg-[#DDE5EE] text-[#2C3E55]",
                      prop.badgeClassName,
                    )}
                  >
                    {prop.badge}
                  </span>
                </div>
              </div>

              <h3 className="mt-8 text-center font-sans text-[26px] font-extrabold text-white">{prop.title}</h3>
              <p className="mt-2.5 max-w-[340px] text-center font-sans text-[17px] leading-[25.5px] text-white/88">{prop.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
