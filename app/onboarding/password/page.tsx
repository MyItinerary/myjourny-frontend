import type { Metadata } from "next";
import { Suspense } from "react";

import { RedirectSignedIn } from "@/lib/auth/redirect-signed-in";

import { PasswordContent } from "./content";

export const metadata: Metadata = {
  title: "Create a password | MyJourny",
};

export default function PasswordPage() {
  return (
    <Suspense fallback={null}>
      <RedirectSignedIn />
      <PasswordContent />
    </Suspense>
  );
}
