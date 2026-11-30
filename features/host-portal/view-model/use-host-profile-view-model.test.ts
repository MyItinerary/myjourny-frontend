import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostProfileViewModel } from "./use-host-profile-view-model";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  query: "",
  user: { fullName: "Tunde Bakare", email: "tunde.bakare@gmail.com" } as { fullName: string | null; email: string | null } | null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock("@/lib/auth/session-store", () => ({
  useSession: () => ({ user: nav.user }),
  getTokens: () => ({ accessToken: null, refreshToken: null }),
}));
const toast = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const guide = {
  id: "guide-1",
  display_name: "Tunde Ade",
  headline: "Lagos local guide",
  about: "I know the city well.",
  city: "Lagos",
  languages: ["English", "Yoruba"],
  specialities: ["Food", "History"],
};
const preferences = {
  pre_trip_reminder: { email: true, push: true, in_app: true },
  safety_alert: { email: true, push: true, in_app: true },
  itinerary_update: { email: true, push: true, in_app: true },
  booking_confirmations: { email: true, push: true, in_app: true },
  cancellations_refunds: { email: true, push: true, in_app: true },
  payment_status: { email: true, push: false, in_app: true },
  host_messages: { email: true, push: true, in_app: true },
  review_requests: { email: false, push: true, in_app: true },
  weekly_drop: { email: false, push: false, in_app: false },
  product_news: { email: false, push: false, in_app: false },
};

beforeEach(() => {
  nav.query = "";
  nav.user = { fullName: "Tunde Bakare", email: "tunde.bakare@gmail.com" };
  nav.push.mockReset();
  toast.info.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
  server.use(
    http.get(apiUrl("/guide/me"), () => HttpResponse.json(guide)),
    http.put(apiUrl("/guide/me"), () => HttpResponse.json(guide)),
    http.get(apiUrl("/guide/verification"), () => HttpResponse.json(
      { detail: "No verification details found" }, { status: 404 },
    )),
    http.post(apiUrl("/guide/verification"), () => HttpResponse.json({
      id: 8,
      guide_id: "guide-1",
      status: "pending",
      id_document_type: "passport",
      id_document_number: "B98765432",
      id_document_url: null,
      submitted_at: "2026-11-30T10:00:00",
      reviewed_at: null,
      notes: null,
    })),
    http.get(apiUrl("/notifications/preferences"), () => HttpResponse.json(preferences)),
    http.put(apiUrl("/notifications/preferences"), () => HttpResponse.json(preferences)),
  );
});

const render = () => renderHookWithProviders(() => useHostProfileViewModel());

describe("host profile pane navigation", () => {
  it("opens personal information with the account profile and all panes", async () => {
    const { result } = render();

    expect(result.current.header.title).toBe("Your profile");
    expect(result.current.nav.map((item) => item.label)).toEqual([
      "Personal information", "Your public profile", "Verification", "Notifications", "Payouts", "Tax and documents", "Login and security",
    ]);
    expect(result.current.pane).toBe("personal");
    await waitFor(() => expect(result.current.rows[0].value).toBe("Tunde Ade"));
    expect(result.current.profileForm?.fields.map((field) => field.key)).toEqual(["display_name", "city"]);
  });

  it("loads public fields into the editor and guest preview", async () => {
    const { result } = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));

    act(() => result.current.onPane("public"));

    expect(result.current.profileForm?.fields.map((field) => field.key)).toEqual(["headline", "about", "languages", "specialities"]);
    expect(result.current.profileForm?.fields[2].value).toBe("English, Yoruba");
    expect(result.current.preview).toMatchObject({ name: "Tunde Ade", line: "Lagos local guide · Lagos", bio: "I know the city well." });
  });

  it("saves personal fields to the shared guide profile endpoint", async () => {
    let body: unknown;
    server.use(http.put(apiUrl("/guide/me"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ ...guide, display_name: "Tunde A.", city: "Ibadan" });
    }));
    const { result } = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));

    act(() => result.current.profileForm!.onChange("display_name", "Tunde A."));
    act(() => result.current.profileForm!.onChange("city", "Ibadan"));
    act(() => result.current.profileForm!.onSave());

    await waitFor(() => expect(body).toEqual({ display_name: "Tunde A.", city: "Ibadan" }));
    await waitFor(() => expect(result.current.rows[0].value).toBe("Tunde A."));
    expect(toast.success).toHaveBeenCalledWith("Profile saved.");
  });

  it("saves public profile lists using the backend's specialities spelling", async () => {
    let body: unknown;
    server.use(http.put(apiUrl("/guide/me"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ ...guide, ...body as object });
    }));
    const { result } = render();
    await waitFor(() => expect(result.current.profileForm?.fields[0].value).toBe("Tunde Ade"));
    act(() => result.current.onPane("public"));
    act(() => result.current.profileForm!.onChange("languages", "English, French"));
    act(() => result.current.profileForm!.onChange("specialities", "Food, History"));
    act(() => result.current.profileForm!.onSave());

    await waitFor(() => expect(body).toEqual({
      headline: "Lagos local guide",
      about: "I know the city well.",
      languages: ["English", "French"],
      specialities: ["Food", "History"],
    }));
  });

  it("shows an unsubmitted verification pane and submits the document details", async () => {
    let body: unknown;
    server.use(http.post(apiUrl("/guide/verification"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({
        id: 8,
        guide_id: "guide-1",
        status: "pending",
        id_document_type: "passport",
        id_document_number: "B98765432",
        id_document_url: null,
        submitted_at: "2026-11-30T10:00:00",
        reviewed_at: null,
        notes: null,
      });
    }));
    const { result } = render();
    act(() => result.current.onPane("verify"));
    await waitFor(() => expect(result.current.verification?.loading).toBe(false));
    expect(result.current.verification?.status).toBeNull();

    act(() => result.current.verification!.onDocumentTypeChange("passport"));
    act(() => result.current.verification!.onDocumentNumberChange("B98765432"));
    act(() => result.current.verification!.onSubmit());

    await waitFor(() => expect(body).toEqual({ id_document_type: "passport", id_document_number: "B98765432" }));
    await waitFor(() => expect(result.current.verification?.status).toBe("pending"));
    expect(toast.success).toHaveBeenCalledWith("Verification details submitted.");
  });

  it("exposes reviewer feedback from the verification response", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json({
      id: 7,
      guide_id: "guide-1",
      status: "rejected",
      id_document_type: "passport",
      id_document_number: "A12345678",
      id_document_url: null,
      submitted_at: "2026-11-20T15:00:00",
      reviewed_at: "2026-11-22T09:30:00",
      notes: "Please upload a clearer image.",
    })));
    const { result } = render();
    act(() => result.current.onPane("verify"));

    await waitFor(() => expect(result.current.verification?.notes).toBe("Please upload a clearer image."));
    expect(result.current.verification?.status).toBe("rejected");
  });

  it("loads backend notification rows and persists a single changed channel", async () => {
    let body: unknown;
    server.use(http.put(apiUrl("/notifications/preferences"), async ({ request }) => {
      body = await request.json();
      return HttpResponse.json(preferences);
    }));
    const { result } = render();
    act(() => result.current.onPane("notify"));
    await waitFor(() => expect(result.current.notifications?.rows).toHaveLength(10));

    expect(result.current.notifications?.channels).toEqual(["Email", "Push", "In-app"]);
    expect(result.current.notifications?.rows[3].cells.every((cell) => cell.locked)).toBe(true);
    act(() => result.current.notifications!.onToggle(3, 0));
    expect(body).toBeUndefined();
    act(() => result.current.notifications!.onToggle(0, 1));

    await waitFor(() => expect(body).toEqual({ pre_trip_reminder: { push: false } }));
  });

  it("reuses the account password dialog from the security pane", async () => {
    const { result } = render();
    act(() => result.current.onPane("security"));
    const passwordRow = result.current.rows.find((row) => row.label === "Password")!;

    act(() => result.current.onRowAction(passwordRow));

    expect(result.current.passwordDialog.open).toBe(true);
  });

  it("keeps existing payout routing and schedule controls", () => {
    const { result } = render();
    act(() => result.current.onPane("payouts"));
    act(() => result.current.onRowAction({ label: "Next payout", value: "Next", action: "See earnings", link: "earnings" }));
    expect(nav.push).toHaveBeenCalledWith("/host/dashboard/earnings");
    act(() => result.current.payouts!.onSchedule("booking"));
    expect(result.current.payouts?.schedules.find((schedule) => schedule.selected)?.key).toBe("booking");
  });
});
