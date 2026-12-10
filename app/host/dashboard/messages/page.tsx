import { Suspense } from "react";

import { HostMessagesContent } from "./content";

// The content reads the URL (?booking=, ?preview=full), which needs a Suspense boundary.
export default function HostMessagesPage() {
  return (
    <Suspense>
      <HostMessagesContent />
    </Suspense>
  );
}
