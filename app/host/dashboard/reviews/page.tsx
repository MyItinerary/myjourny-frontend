import { Suspense } from "react";

import { HostReviewsContent } from "./content";

// The content reads the URL (?preview=full), which needs a Suspense boundary.
export default function HostReviewsPage() {
  return (
    <Suspense>
      <HostReviewsContent />
    </Suspense>
  );
}
