import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderHookWithProviders } from "@/test/utils/render";

import { useHostScanViewModel } from "./use-host-scan-view-model";

const camera = vi.hoisted(() => ({ onRead: (_text: string) => {}, start: vi.fn(), stop: vi.fn() }));
vi.mock("./use-qr-camera", () => ({
  useQrCamera: (onRead: (text: string) => void) => {
    camera.onRead = onRead;
    return { state: "off", attachVideo: vi.fn(), start: camera.start, stop: camera.stop };
  },
}));

const ID = "ab12cd34-0000-4000-8000-000000000001";
const AMAKA = {
  id: ID,
  status: "confirmed",
  payment_status: "paid",
  experience_title: "Lagoon kayak",
  requested_datetime: "2026-12-10T07:30:00",
  party_size: 2,
  guest: { name: "Amaka Eze" },
  checked_in_at: "2026-12-10T07:20:00",
  created_at: "2026-12-01T10:00:00",
};

function serve(reply: () => Response) {
  const sent: unknown[] = [];
  server.use(
    http.post(apiUrl("/bookings/guide/check-in"), async ({ request }) => {
      sent.push(await request.json());
      return reply();
    }),
  );
  return sent;
}

describe("useHostScanViewModel", () => {
  it("checks a guest in from a scanned ticket and says who it was", async () => {
    const sent = serve(() => HttpResponse.json(AMAKA));
    const { result } = renderHookWithProviders(() => useHostScanViewModel());
    act(() => camera.onRead("eyJh.eyJz.c2ln"));
    await waitFor(() => expect(result.current.result).toMatchObject({ kind: "in", name: "Amaka Eze", guests: "2 guests" }));
    expect(sent).toEqual([{ token: "eyJh.eyJz.c2ln" }]);
    expect(result.current.result).toMatchObject({ line: "Lagoon kayak · Thu 10 Dec, 07:30", bookingHref: `/host/dashboard/bookings?booking=${ID}` });

    act(() => result.current.onDismiss());
    expect(result.current.result).toBeNull();
  });

  it("checks a typed booking code in and clears the box", async () => {
    const sent = serve(() => HttpResponse.json(AMAKA));
    const { result } = renderHookWithProviders(() => useHostScanViewModel());
    expect(result.current.canCheckCode).toBe(false);
    act(() => result.current.onCodeChange("ab12-cd34"));
    expect(result.current).toMatchObject({ code: "AB12CD34", canCheckCode: true });
    act(() => result.current.onCheckCode());
    await waitFor(() => expect(result.current.result?.kind).toBe("in"));
    expect(sent).toEqual([{ code: "AB12CD34" }]);
    expect(result.current.code).toBe("");
  });

  it("says why itin turned a ticket away", async () => {
    serve(() => HttpResponse.json({ detail: "This ticket is for Sat 13 Jun, not today." }, { status: 409 }));
    const { result } = renderHookWithProviders(() => useHostScanViewModel());
    act(() => camera.onRead("eyJh.eyJz.c2ln"));
    await waitFor(() => expect(result.current.result).toEqual({ kind: "problem", message: "This ticket is for Sat 13 Jun, not today." }));
  });

  it("doesn't ask itin about a QR that isn't a ticket", () => {
    const sent = serve(() => HttpResponse.json(AMAKA));
    const { result } = renderHookWithProviders(() => useHostScanViewModel());
    act(() => camera.onRead("https://example.com/menu"));
    expect(result.current.result).toMatchObject({ kind: "problem" });
    expect(sent).toEqual([]);
  });

  it("starts and stops the camera", () => {
    const { result } = renderHookWithProviders(() => useHostScanViewModel());
    act(() => result.current.onStartCamera());
    act(() => result.current.onStopCamera());
    expect(camera.start).toHaveBeenCalled();
    expect(camera.stop).toHaveBeenCalled();
    expect(result.current.backHref).toBe("/host/dashboard/bookings");
  });
});
