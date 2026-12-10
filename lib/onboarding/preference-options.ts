
export interface PreferenceOption {
  id: string;
  /** The option's illustration. */
  icon: string;
  label: string;
  description: string;
}

export const INTEREST_OPTIONS: PreferenceOption[] = [
  {
    id: "food",
    icon: "/images/discovery/categories/local-food-drinks.png",
    label: "Local food & drinks",
    description: "Street eats, cafés, and hidden spots",
  },
  {
    id: "culture",
    icon: "/images/discovery/categories/culture-history.png",
    label: "Culture & history",
    description: "Museums, heritage, and local stories",
  },
  {
    id: "nature",
    icon: "/images/discovery/categories/nature-outdoors.png",
    label: "Nature & outdoors",
    description: "Fresh air, trails, and open spaces",
  },
  {
    id: "art",
    icon: "/images/discovery/categories/art-creativity.png",
    label: "Art & creativity",
    description: "Galleries, murals, and creative spaces",
  },
  {
    id: "wellness",
    icon: "/images/discovery/categories/wellness-calm.png",
    label: "Wellness & calm",
    description: "Spas, quiet spots, and slow moments",
  },
  {
    id: "street-life",
    icon: "/images/discovery/categories/street-life.png",
    label: "Street life",
    description: "Markets, corners, and everyday buzz",
  },
  {
    id: "events",
    icon: "/images/discovery/categories/events-live-shows.png",
    label: "Events & live shows",
    description: "Concerts, festivals, and live energy",
  },
];

export const ENERGY_OPTIONS: PreferenceOption[] = [
  {
    id: "chill",
    icon: "/images/onboarding/pace/chill.png",
    label: "Relaxed",
    description: "Slow starts, easy plans",
  },
  {
    id: "balanced",
    icon: "/images/onboarding/pace/balanced.png",
    label: "Balanced mix",
    description: "A mix of downtime and doing things",
  },
  {
    id: "exploratory",
    icon: "/images/onboarding/pace/exploratory.png",
    label: "Exploratory",
    description: "Discovering new spots as you go",
  },
  {
    id: "high",
    icon: "/images/onboarding/pace/high.png",
    label: "Packed and energetic",
    description: "High energy, back-to-back plans",
  },
];

export const VIBE_OPTIONS: PreferenceOption[] = [
  {
    id: "escape",
    icon: "/images/onboarding/vibe/escape.png",
    label: "Escape & reset",
    description: "Slow down, breathe, and switch off.",
  },
  {
    id: "learn",
    icon: "/images/onboarding/vibe/learn.png",
    label: "Learn something new",
    description: "Pick up a skill or a new story.",
  },
  {
    id: "adventure",
    icon: "/images/onboarding/vibe/adventure.png",
    label: "Adventure & novelty",
    description: "New, exciting, and a little wild",
  },
  {
    id: "romance",
    icon: "/images/onboarding/vibe/romance.png",
    label: "Romance & connection",
    description: "To deepen or spark a connection",
  },
  {
    id: "celebrate",
    icon: "/images/onboarding/vibe/celebrate.png",
    label: "Celebrate something",
    description: "To celebrate milestones and wins",
  },
  {
    id: "local-scene",
    icon: "/images/onboarding/vibe/local-scene.png",
    label: "Explore the local scene",
    description: "To see how locals live, eat, play",
  },
];

export const SOCIAL_OPTIONS: PreferenceOption[] = [
  {
    id: "solo",
    icon: "/images/onboarding/who-with/solo.png",
    label: "Solo, at my own pace",
    description: "Just me, moving how I want",
  },
  {
    id: "couple",
    icon: "/images/onboarding/who-with/couple.png",
    label: "With a partner",
    description: "Sharing the moment, just us two",
  },
  {
    id: "group",
    icon: "/images/onboarding/who-with/group.png",
    label: "Small group (3–4 people)",
    description: "A tight crew, easy and close",
  },
  {
    id: "open",
    icon: "/images/onboarding/who-with/open.png",
    label: "Big group energy",
    description: "The more the merrier",
  },
  {
    id: "low_interaction",
    icon: "/images/onboarding/who-with/low_interaction.png",
    label: "Low-interaction, minimal crowds",
    description: "Depends on how good it is",
  },
];

export const BUDGET_OPTIONS: PreferenceOption[] = [
  {
    id: "low",
    icon: "/images/onboarding/budget/low.png",
    label: "Low",
    description: "I prefer simple experiences that still feel meaningful",
  },
  {
    id: "medium",
    icon: "/images/onboarding/budget/medium.png",
    label: "Medium",
    description: "I'm happy to pay for quality if it's worth it",
  },
  {
    id: "high",
    icon: "/images/onboarding/budget/high.png",
    label: "High",
    description: "I want curated, special experiences and don't mind paying more",
  },
  {
    id: "flexible",
    icon: "/images/onboarding/budget/flexible.png",
    label: "Flexible",
    description: "It really depends on how good the experience is",
  },
];

export function getInterestsSummary(ids?: string[]): string {
  if (!ids || ids.length === 0) return "Escape & reset, Adventure…";
  const labels = ids.map((id) => {
    const found = INTEREST_OPTIONS.find((opt) => opt.id === id);
    return found ? found.label : id;
  });
  return labels.join(", ");
}

export function getEnergySummary(id?: string): string {
  if (!id) return "Packed & energetic";
  const found = ENERGY_OPTIONS.find((opt) => opt.id === id);
  return found ? found.label : id;
}

export function getVibeSummary(ids?: string[]): string {
  if (!ids || ids.length === 0) return "Local food & drinks, Nature…";
  const labels = ids.map((id) => {
    const found = VIBE_OPTIONS.find((opt) => opt.id === id);
    return found ? found.label : id;
  });
  return labels.join(", ");
}

export function getSocialSummary(id?: string): string {
  if (!id) return "Solo at my own pace";
  const found = SOCIAL_OPTIONS.find((opt) => opt.id === id);
  return found ? found.label : id;
}

export function getBudgetSummary(id?: string): string {
  if (!id) return "Medium";
  const found = BUDGET_OPTIONS.find((opt) => opt.id === id);
  return found ? found.label : id;
}
