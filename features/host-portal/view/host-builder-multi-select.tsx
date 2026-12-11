import { Check, ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/** A field where several options can be picked from a list. The ones picked show as chips in the field,
 * each with an X to take it off; the list stays open while picking and closes on a click outside or Escape. */
export function MultiSelect({
  label,
  placeholder,
  options,
  selected,
  onToggle,
}: {
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const picked = options.filter((o) => selected.includes(o.value));
  return (
    <div ref={ref} className="relative">
      <div
        className={cn(
          "flex min-h-12 w-full items-center gap-2 rounded-xl bg-white py-1.5 pr-3.5 pl-3 text-[15px]",
          open ? "shadow-[inset_0_0_0_1.5px_#F5032D]" : "shadow-[inset_0_0_0_1px_#E7E7E7]",
        )}
      >
        <div className="flex flex-1 flex-wrap gap-1.5">
          {picked.map((o) => (
            <span key={o.value} className="flex items-center gap-1 rounded-full bg-[#F4F2EE] py-1 pr-1.5 pl-3 text-[13px] text-[#333134]">
              {o.label}
              <button type="button" aria-label={`Remove ${o.label}`} onClick={() => onToggle(o.value)} className="flex size-5 cursor-pointer items-center justify-center rounded-full hover:bg-[#E7E7E7]">
                <X aria-hidden className="size-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            aria-label={label}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className={cn("min-h-8 min-w-24 flex-1 cursor-pointer text-left", "text-[#A09DA3]")}
          >
            {picked.length ? "Add another" : placeholder}
          </button>
        </div>
        <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-[#6F6B72] transition-transform", open && "rotate-180")} />
      </div>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          aria-multiselectable
          className="absolute top-[calc(100%+6px)] left-0 z-40 flex max-h-60 w-full flex-col overflow-y-auto rounded-[14px] bg-white p-1.5 shadow-[inset_0_0_0_1px_#E7E7E7,0_12px_32px_rgba(16,24,40,0.14)]"
        >
          {options.map((o) => {
            const on = selected.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => onToggle(o.value)}
                className={cn("flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-[9px] px-[11px] text-left text-sm", on ? "bg-[#FEF2F3] font-medium text-[#F5032D]" : "hover:bg-[#F5F5F5]")}
              >
                <span className="flex-1">{o.label}</span>
                {on && <Check aria-hidden className="size-4" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
