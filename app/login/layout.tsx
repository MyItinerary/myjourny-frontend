import type { ReactNode } from "react";

import { RedirectSignedIn } from "@/lib/auth/redirect-signed-in";

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RedirectSignedIn />
      {children}
    </>
  );
}
