import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Every empty page reads the same (Figma 2781:10573 wishlist, 2360:33913 my experiences): an
// unframed illustration (72px, 120px from sm), a 24px title, a 16px body and the standard pill CTA,
// 45px apart from sm.
export function EmptyStateView({
  imageSrc,
  title,
  body,
  ctaLabel,
  href,
  className,
}: {
  imageSrc: string;
  title: string;
  body: string;
  ctaLabel: string;
  href: string;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto flex w-full max-w-7xl flex-col items-center gap-6 px-6 py-12 text-center sm:gap-[45px] sm:py-20", className)}>
      <div className="relative size-[72px] sm:size-[120px]">
        <Image src={imageSrc} alt="" fill sizes="120px" className="object-contain" priority />
      </div>
      <div className="flex w-full max-w-[696px] flex-col gap-2 sm:gap-4">
        <h2 className="font-heading text-2xl font-bold text-[#130404]">{title}</h2>
        <p className="font-sans text-base text-[#6F6B72]">{body}</p>
      </div>
      <Button size="cta" render={<Link href={href} />}>
        {ctaLabel}
      </Button>
    </div>
  );
}
