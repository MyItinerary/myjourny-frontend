import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostSidebarData } from "./host-sidebar-data";

const session = vi.hoisted(() => ({
  value: {
    user: null as { fullName: string | null; email: string | null; avatarUrl: string | null } | null,
    hydrated: true,
  },
}));
vi.mock("@/lib/auth/session-store", () => ({
  useSession: () => session.value,
  getTokens: () => ({ accessToken: null, refreshToken: null }),
  setTokens: vi.fn(),
  clearAuth: vi.fn(),
}));

function serveDashboard() {
  server.use(
    http.get(apiUrl("/guide/dashboard"), () =>
      HttpResponse.json({
        counts: {
          listings: { total: 3, active: 2, inactive: 1, draft: 0 },
          bookings: { total: 4, upcoming: 2, completed: 1, cancelled: 1 },
        },
      }),
    ),
  );
}

function serveVerification(status: string, applicantType: "individual" | "business" = "individual") {
  server.use(
    http.get(apiUrl("/guide/verification"), () =>
      HttpResponse.json({ id: 1, guide_id: "guide-1", status, applicant_type: applicantType, submitted_at: "2026-11-30T09:00:00" }),
    ),
  );
}

beforeEach(() => {
  session.value = { user: null, hydrated: true };
});

describe("useHostSidebarData", () => {
  it("loads the guide counts and verification badge with their profile details", async () => {
    session.value = { user: { fullName: " Tunde Bakare ", email: "t@example.com", avatarUrl: "/t.jpg" }, hydrated: true };
    serveDashboard();
    serveVerification("approved");
    const { result } = renderHookWithProviders(() => useHostSidebarData(null));

    await waitFor(() => expect(result.current.host.loading).toBe(false));
    expect(result.current.host).toEqual({ name: "Tunde Bakare", photoUrl: "/t.jpg", verification: "verified", loading: false });
    expect(result.current.counts).toEqual({ listings: 3, bookings: 2 });
  });

  it("uses the registered business badge for approved business applicants", async () => {
    serveDashboard();
    serveVerification("approved", "business");
    const { result } = renderHookWithProviders(() => useHostSidebarData(null));
    await waitFor(() => expect(result.current.host.verification).toBe("business"));
  });

  it.each([
    ["pending", "review"],
    ["rejected", "info"],
  ] as const)("maps %s verification to the %s badge", async (status, expected) => {
    serveDashboard();
    serveVerification(status);
    const { result } = renderHookWithProviders(() => useHostSidebarData(null));
    await waitFor(() => expect(result.current.host.verification).toBe(expected));
  });

  it("falls back to the email, then a generic name, if the account has no display name", async () => {
    serveDashboard();
    serveVerification("approved");
    session.value = { user: { fullName: null, email: "t@example.com", avatarUrl: null }, hydrated: true };
    const { result, rerender } = renderHookWithProviders(() => useHostSidebarData(null));
    expect(result.current.host.name).toBe("t@example.com");

    session.value = { user: null, hydrated: true };
    rerender();
    expect(result.current.host.name).toBe("Your account");
  });

  it("asks itin for nothing in the design preview, and doesn't sit loading", async () => {
    const requests: string[] = [];
    server.events.on("request:start", ({ request }) => {
      requests.push(new URL(request.url).pathname);
    });
    serveDashboard();
    serveVerification("approved");
    const { result } = renderHookWithProviders(() => useHostSidebarData("full"));

    expect(result.current.host.loading).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(requests.filter((path) => path.includes("/guide/"))).toEqual([]);
    server.events.removeAllListeners();
  });

  it("stays loading until the session has been read", () => {
    session.value = { user: null, hydrated: false };
    const { result } = renderHookWithProviders(() => useHostSidebarData(null));
    expect(result.current.host.loading).toBe(true);
  });
});
