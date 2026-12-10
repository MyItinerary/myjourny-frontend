import {
  Activity,
  BookOpen,
  Flower2,
  Gamepad2,
  ShoppingBag,
  Sparkles,
  Waves,
  type LucideIcon,
} from "lucide-react";

import Image from "next/image";

import { categoryArt, EVENT_ART } from "@/lib/category-art";

import type { ListingType } from "../model/search-results.types";

// Outline icons for the categories the design has no illustration for yet.
const ICONS: Record<string, LucideIcon> = {
  "water-activity": Waves,
  "fitness-movement": Activity,
  "games-social": Gamepad2,
  "fandom-subculture": Sparkles,
  "faith-spirituality": Flower2,
  "books-ideas": BookOpen,
  "fashion-style": ShoppingBag,
};

/**
 * The icon a category carries in the panel: its illustration (lib/category-art), the Events
 * illustration for every event category, and an outline icon for categories the design has no art for.
 */
export function CategoryIcon({ slug, label, kind, className }: { slug: string; label?: string; kind?: ListingType; className?: string }) {
  const art = kind === "events" ? EVENT_ART : categoryArt(slug, label);
  if (art) return <Image src={art} alt="" width={24} height={24} className={className ?? "size-6 shrink-0 object-contain"} />;
  const Icon = ICONS[slug] ?? Sparkles;
  return <Icon aria-hidden className={className ?? "size-5"} />;
}
