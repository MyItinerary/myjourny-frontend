import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RedirectSignedIn } from "./redirect-signed-in";
import { clearAuth, setAuth } from "./session-store";

const router = { replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const signIn = () =>
  setAuth({ access_token: "a", refresh_token: "r" }, { id: "1", email: "ada@example.com", fullName: null, avatarUrl: null });

describe("RedirectSignedIn", () => {
  beforeEach(() => {
    router.replace.mockClear();
    window.history.replaceState(null, "", "/login");
  });
  afterEach(() => clearAuth());

  it("leaves someone who is signed out on the page", () => {
    render(<RedirectSignedIn />);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("sends someone signed in to the home page", () => {
    signIn();
    render(<RedirectSignedIn />);
    expect(router.replace).toHaveBeenCalledWith("/");
  });

  it("sends them where the link was taking them", () => {
    signIn();
    window.history.replaceState(null, "", "/login?next=%2Fbecome-a-guide%2Fapply");
    render(<RedirectSignedIn />);
    expect(router.replace).toHaveBeenCalledWith("/become-a-guide/apply");
  });

  it.each(["https://evil.example", "//evil.example"])("never leaves the site (%s)", (next) => {
    signIn();
    window.history.replaceState(null, "", `/login?next=${encodeURIComponent(next)}`);
    render(<RedirectSignedIn />);
    expect(router.replace).toHaveBeenCalledWith("/");
  });
});
