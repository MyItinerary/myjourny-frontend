import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import {
  fetchGuidePreviewToken,
  missingForPublish,
  useCategoryNames,
  useDeleteGuideExperience,
  useDuplicateGuideExperience,
  useGuideBulkListingAction,
  useGuideExperience,
  useGuideExperiences,
  useGuideListingAction,
} from "./guide-listings-api";

describe("guide experiences api", () => {
  it("lists the guide's experiences", async () => {
    server.use(http.get(apiUrl("/guide/experiences"), () => HttpResponse.json([{ id: "e1", status: "ACTIVE", title: "Kayak" }])));
    const { result } = renderHookWithProviders(() => useGuideExperiences(true));
    await waitFor(() => expect(result.current.data).toEqual([{ id: "e1", status: "ACTIVE", title: "Kayak" }]));
  });

  it("waits while it isn't enabled", () => {
    const { result } = renderHookWithProviders(() => useGuideExperiences(false));
    expect(result.current.fetchStatus).toBe("idle");
  });

  it("loads one experience from the guide endpoint", async () => {
    server.use(http.get(apiUrl("/guide/experiences/e1"), () => HttpResponse.json({ id: "e1", status: "INACTIVE", title: "Kayak" })));
    const { result } = renderHookWithProviders(() => useGuideExperience("e1", true));
    await waitFor(() => expect(result.current.data?.status).toBe("INACTIVE"));
  });

  it("gets a preview token for one of the guide's experiences", async () => {
    server.use(
      http.post(apiUrl("/guide/experiences/e1/preview-token"), () =>
        HttpResponse.json({ token: "tok", expires_at: "2026-11-16T10:30:00Z" }),
      ),
    );
    await expect(fetchGuidePreviewToken("e1")).resolves.toBe("tok");
  });

  it("deletes an experience and reloads the list", async () => {
    let lists = 0;
    let deleted = "";
    server.use(
      http.get(apiUrl("/guide/experiences"), () => {
        lists += 1;
        return HttpResponse.json([]);
      }),
      http.delete(apiUrl("/experiences/:id"), ({ params }) => {
        deleted = String(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { result } = renderHookWithProviders(() => ({ list: useGuideExperiences(true), remove: useDeleteGuideExperience() }));
    await waitFor(() => expect(lists).toBe(1));

    await act(() => result.current.remove.mutateAsync("e1"));

    expect(deleted).toBe("e1");
    await waitFor(() => expect(lists).toBe(2));
  });

  it("sends a listing action and returns the changed listing", async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl("/guide/experiences/e1/status"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ id: "e1", status: "INACTIVE", title: "Kayak", paused_at: "2026-12-02T09:00:00" });
      }),
    );
    const { result } = renderHookWithProviders(() => useGuideListingAction());

    let changed: unknown;
    await act(async () => {
      changed = await result.current.mutateAsync({ id: "e1", action: "pause" });
    });

    expect(sent).toEqual({ action: "pause" });
    expect(changed).toMatchObject({ paused_at: "2026-12-02T09:00:00" });
  });

  it("sends several listings at once and returns what was skipped", async () => {
    let sent: unknown;
    server.use(
      http.post(apiUrl("/guide/experiences/bulk-status"), async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ updated: ["e1"], skipped: [{ id: "e2", reason: "Experience not found" }] });
      }),
    );
    const { result } = renderHookWithProviders(() => useGuideBulkListingAction());

    let out: unknown;
    await act(async () => {
      out = await result.current.mutateAsync({ ids: ["e1", "e2"], action: "archive" });
    });

    expect(sent).toEqual({ ids: ["e1", "e2"], action: "archive" });
    expect(out).toEqual({ updated: ["e1"], skipped: [{ id: "e2", reason: "Experience not found" }] });
  });

  it("duplicates a listing and returns the copy", async () => {
    server.use(
      http.post(apiUrl("/guide/experiences/e1/duplicate"), () =>
        HttpResponse.json({ id: "e2", status: "INACTIVE", title: "Copy of Kayak" }, { status: 201 }),
      ),
    );
    const { result } = renderHookWithProviders(() => useDuplicateGuideExperience());

    let copy: unknown;
    await act(async () => {
      copy = await result.current.mutateAsync("e1");
    });

    expect(copy).toMatchObject({ id: "e2", title: "Copy of Kayak" });
  });

  it("reads what's missing only from a publish-checklist 422", () => {
    const error = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });
    expect(missingForPublish(error(422, { message: "Add the missing details", missing: ["photo", 3, "pin"] }))).toEqual(["photo", "pin"]);
    expect(missingForPublish(error(422, [{ msg: "field required" }]))).toBeNull();
    expect(missingForPublish(error(409, { message: "Restore this listing first" }))).toBeNull();
    expect(missingForPublish(new Error("offline"))).toBeNull();
  });

  it("names categories and subcategories by slug", async () => {
    server.use(
      http.get(apiUrl("/categories"), () =>
        HttpResponse.json([
          { id: 1, parent_id: null, slug: "street-life", text: "Street life", category_type: "interest", is_active: true,
            children: [{ id: 2, parent_id: 1, slug: "neighborhood-walks", text: "Neighborhood walks", category_type: "interest", is_active: true }] },
        ]),
      ),
    );
    const { result } = renderHookWithProviders(() => useCategoryNames());
    await waitFor(() => expect(result.current).toEqual({ "street-life": "Street life", "neighborhood-walks": "Neighborhood walks" }));
  });
});
