import type { Metadata } from "next";
import Image from "next/image";

import { InterstitialScreen } from "@/components/onboarding/interstitial-screen";

export const metadata: Metadata = {
  title: "Let's get to know you | MyJourny",
};

// Figma: "Desktop - 2" (2068:25022) / "Interstitial" (2068:25821), illustration 2781:45292.
export default function GetToKnowYouPage() {
  return (
    <InterstitialScreen
      heading="Let's get to know you better"
      subtitle="Tell us what you're into, and we'll shape MyJourny around you."
      primaryLabel="Continue"
      primaryHref="/onboarding/pace"
      secondaryLabel="i'll do this later"
      secondaryHref="/"
      illustration={
        <Image
          src="/images/onboarding/get-to-know-you.png"
          alt=""
          width={120}
          height={120}
          priority
          className="size-20 lg:size-[120px]"
        />
      }
    />
  );
}
