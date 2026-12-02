"use client";

import { PillQuestionScreen } from "@/components/onboarding/pill-question-screen";
import { getPreferences, setPreference } from "@/lib/onboarding/preferences-store";

const options = [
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

// Figma: "Desktop - 11"/"Desktop - 12" (2068:25410/2068:25450) / "Step 85"/"Step 86" (2068:26165/2068:26199)
export function VibeContent() {
  return (
    <PillQuestionScreen
      heading="What kind of experiences light you up?"
      subtitle="Everyone shows up for different reasons. This helps us recommend better."
      illustration="/images/onboarding/vibe.png"
      options={options}
      continueHref="/onboarding/curating"
      // The last question: it sends the answers off to the loader.
      continueLabel="Submit"
      backHref="/onboarding/budget"
      onContinue={(selected) => setPreference("tripIntent", selected)}
      getInitialSelected={() => getPreferences().tripIntent}
    />
  );
}
