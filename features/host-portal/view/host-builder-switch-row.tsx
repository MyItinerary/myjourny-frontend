import { cn } from "@/lib/utils";

/** A title and a line about it, with an on/off switch beside them. */
export function SwitchRow({ title, hint, on, onToggle }: { title: string; hint: string; on: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center gap-3.5">
      <div className="flex-1">
        <div className="text-[13.5px] font-medium">{title}</div>
        <div className="mt-0.5 text-xs text-[#6F6B72]">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={onToggle}
        className={cn("relative h-[26px] w-[46px] shrink-0 cursor-pointer rounded-full transition-colors", on ? "bg-[#F5032D]" : "bg-[#E0E0E0]")}
      >
        <span className={cn("absolute top-[3px] size-5 rounded-full bg-white transition-[left]", on ? "left-[23px]" : "left-[3px]")} />
      </button>
    </div>
  );
}
