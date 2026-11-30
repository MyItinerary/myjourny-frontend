import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { clearAuth, setAuth } from "@/lib/auth/session-store";
import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useGuideProfile, useGuideVerification, useSubmitGuideVerification, useUpdateGuideProfile } from "./profile-data";

const profile = {
  id: "guide-1",
  display_name: "Tunde Ade",
  headline: "Lagos local guide",
  about: "I know the city well.",
  city: "Lagos",
  languages: ["English", "Yoruba"],
  specialities: ["Food", "History"],
};

const verification = {
  id: 7,
  guide_id: "guide-1",
  status: "rejected" as const,
  id_document_type: "passport",
  id_document_number: "A12345678",
  id_document_url: null,
  submitted_at: "2026-11-20T15:00:00",
  reviewed_at: "2026-11-22T09:30:00",
  notes: "Please upload a clearer image of the document.",
};

beforeEach(() => {
  setAuth({ access_token: "access-token", refresh_token: "refresh-token" }, {
    id: "guide-1", email: "guide@example.com", fullName: "Tunde Ade", avatarUrl: null,
  });
});

afterEach(() => clearAuth());

describe("guide profile API hooks", () => {
  it("loads the signed-in guide profile", async () => {
    server.use(http.get(apiUrl("/guide/me"), () => HttpResponse.json(profile)));
    const { result } = renderHookWithProviders(() => useGuideProfile());

    await waitFor(() => expect(result.current.data).toEqual(profile));
  });

  it("sends only changed profile fields and stores the updated profile", async () => {
    let requestBody: unknown;
    const updated = { ...profile, city: "Ibadan" };
    server.use(http.put(apiUrl("/guide/me"), async ({ request }) => {
      requestBody = await request.json();
      return HttpResponse.json(updated);
    }));
    const { result } = renderHookWithProviders(() => ({ profile: useGuideProfile(), update: useUpdateGuideProfile() }));

    await result.current.update.mutateAsync({ city: "Ibadan" });

    expect(requestBody).toEqual({ city: "Ibadan" });
    await waitFor(() => expect(result.current.profile.data).toEqual(updated));
  });

  it("treats the specific no-submission 404 as an empty verification state", async () => {
    server.use(http.get(apiUrl("/guide/verification"), () => HttpResponse.json(
      { detail: "No verification details found" }, { status: 404 },
    )));
    const { result } = renderHookWithProviders(() => useGuideVerification());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("loads reviewer notes and uses the POST response as the current status", async () => {
    let requestBody: unknown;
    server.use(
      http.get(apiUrl("/guide/verification"), () => HttpResponse.json(verification)),
      http.post(apiUrl("/guide/verification"), async ({ request }) => {
        requestBody = await request.json();
        return HttpResponse.json({ ...verification, id: 8, status: "pending", notes: null });
      }),
    );
    const { result } = renderHookWithProviders(() => ({
      query: useGuideVerification(),
      submit: useSubmitGuideVerification(),
    }));

    await waitFor(() => expect(result.current.query.data?.notes).toBe(verification.notes));
    const response = await result.current.submit.mutateAsync({
      id_document_type: "passport",
      id_document_number: "B98765432",
    });

    expect(requestBody).toEqual({ id_document_type: "passport", id_document_number: "B98765432" });
    expect(response.status).toBe("pending");
    await waitFor(() => expect(result.current.query.data).toMatchObject({ status: "pending", notes: null }));
  });
});
