import Image from "next/image";
import type { ComponentType, SVGProps } from "react";

import { cn } from "@/lib/utils";

// Figma "Check box pills" (variants 2–9): icon + label + description card.
// Selected state confirmed against 2068:25080 — a 1px brand-red border, no fill change.
// The icon is an illustration's path (Figma 2068:25046 onwards) or an outline icon.
export interface CheckboxPillProps {
  icon: ComponentType<SVGProps<SVGSVGElement>> | string;
  label: string;
  description: string;
  selected: boolean;
  onClick: () => void;
  className?: string;
}

export function CheckboxPill({
  icon: Icon,
  label,
  description,
  selected,
  onClick,
  className,
}: CheckboxPillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-center gap-3 p-3 rounded-[14px] bg-white border text-left transition-colors cursor-pointer lg:gap-4 lg:p-4 lg:rounded-[16px]",
        selected ? "border-brand" : "border-transparent",
        className
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-[#f5f3ef] lg:size-12 lg:rounded-[14px]">
        {typeof Icon === "string" ? (
          <Image src={Icon} alt="" width={32} height={32} className="size-7 object-contain lg:size-8" />
        ) : (
          <Icon className="size-4.5 xl:size-5 text-foreground" />
        )}
      </span>
      <span className="flex flex-col gap-0.5 justify-center min-w-0 flex-1 lg:gap-1">
        <span className="font-sans text-[15px] font-medium leading-[22px] text-[#333134] lg:text-base lg:leading-6">
          {label}
        </span>
        <span className="font-sans text-[13px] font-normal leading-[19px] text-[#6F6B72] lg:text-sm lg:leading-[22px]">
          {description}
        </span>
      </span>
    </button>
  );
}
