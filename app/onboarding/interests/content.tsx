"use client";

import { categoryArt } from "@/lib/category-art";
import { PillQuestionScreen } from "@/components/onboarding/pill-question-screen";
import { getPreferences, setPreference } from "@/lib/onboarding/preferences-store";

const options = [
  {
    id: "food",
    icon: categoryArt("local-food-drinks")!,
    label: "Local food & drinks",
    description: "Street eats, cafés, and hidden spots",
  },
  {
    id: "culture",
    icon: categoryArt("culture-history")!,
    label: "Culture & history",
    description: "Museums, heritage, and local stories",
  },
  {
    id: "nature",
    icon: categoryArt("nature-outdoors")!,
    label: "Nature & outdoors",
    description: "Fresh air, trails, and open spaces",
  },
  {
    id: "art",
    icon: categoryArt("art-creativity")!,
    label: "Art & creativity",
    description: "Galleries, murals, and creative spaces",
  },
  {
    id: "wellness",
    icon: categoryArt("wellness-calm")!,
    label: "Wellness & calm",
    description: "Spas, quiet spots, and slow moments",
  },
  {
    id: "street-life",
    icon: categoryArt("street-life")!,
    label: "Street life",
    description: "Markets, corners, and everyday buzz",
  },
  {
    id: "events",
    icon: categoryArt("events-live-shows")!,
    label: "Events & live shows",
    description: "Concerts, festivals, and live energy",
  },
];

// Figma: "Desktop - 5"/"Desktop - 6" (2068:25114/2068:25178) / "Step 79"/"Step 80" (2068:26001/2068:26053)
export function InterestsContent() {
  return (
    <PillQuestionScreen
      heading="What kind of experiences interest you?"
      subtitle="We'll focus on these first. You can select up to 3"
      illustration="/images/onboarding/interests.png"
      options={options}
      maxSelected={3}
      continueHref="/onboarding/who-with"
      backHref="/onboarding/pace"
      onContinue={(selected) => setPreference("interests", selected)}
      getInitialSelected={() => getPreferences().interests}
    />
  );
}
