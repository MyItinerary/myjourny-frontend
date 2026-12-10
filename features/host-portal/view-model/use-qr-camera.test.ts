import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useQrCamera } from "./use-qr-camera";

const decode = vi.hoisted(() => vi.fn());
vi.mock("jsqr", () => ({ default: decode }));

const stopTrack = vi.fn();
const stream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;

function withCamera(getUserMedia: () => Promise<MediaStream>) {
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn(getUserMedia) } });
}

function mountVideo(result: { current: ReturnType<typeof useQrCamera> }) {
  const video = document.createElement("video");
  Object.defineProperty(video, "videoWidth", { value: 4 });
  Object.defineProperty(video, "videoHeight", { value: 4 });
  video.play = vi.fn(() => Promise.resolve());
  act(() => result.current.attachVideo(video));
  return video;
}

beforeEach(() => {
  // Frames as fast as the event loop allows, so frame-counting tests don't
  // depend on how busy the machine is.
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => setTimeout(() => cb(0), 0) as unknown as number);
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => clearTimeout(id));
  decode.mockReset();
  stopTrack.mockReset();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(64) }),
  } as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "mediaDevices");
});

describe("useQrCamera", () => {
  it("says so when the browser has no camera access at all", async () => {
    const { result } = renderHook(() => useQrCamera(vi.fn()));
    await act(() => result.current.start());
    expect(result.current.state).toBe("unsupported");
  });

  it("says so when camera permission is refused", async () => {
    withCamera(() => Promise.reject(new Error("NotAllowedError")));
    const { result } = renderHook(() => useQrCamera(vi.fn()));
    mountVideo(result);
    await act(() => result.current.start());
    expect(result.current.state).toBe("blocked");
  });

  it("reads a QR once while it stays in view, and lets go of the camera when stopped", async () => {
    withCamera(() => Promise.resolve(stream));
    decode.mockReturnValue({ data: "a.b.c" });
    const onRead = vi.fn();
    const { result } = renderHook(() => useQrCamera(onRead));
    const video = mountVideo(result);
    await act(() => result.current.start());

    expect(result.current.state).toBe("on");
    expect(video.srcObject).toBe(stream);
    await waitFor(() => expect(decode.mock.calls.length).toBeGreaterThan(2));
    expect(onRead).toHaveBeenCalledTimes(1);
    expect(onRead).toHaveBeenCalledWith("a.b.c");

    act(() => result.current.stop());
    expect(stopTrack).toHaveBeenCalled();
    expect(result.current.state).toBe("off");
  });

  it("lets go of the camera when the page closes", async () => {
    withCamera(() => Promise.resolve(stream));
    const { result, unmount } = renderHook(() => useQrCamera(vi.fn()));
    mountVideo(result);
    await act(() => result.current.start());
    unmount();
    expect(stopTrack).toHaveBeenCalled();
  });

  it("reads the same QR again only after it has left the frame", async () => {
    withCamera(() => Promise.resolve(stream));
    let inView = true;
    decode.mockImplementation(() => (inView ? { data: "a.b.c" } : null));
    const onRead = vi.fn();
    const { result } = renderHook(() => useQrCamera(onRead));
    mountVideo(result);
    await act(() => result.current.start());

    await waitFor(() => expect(decode.mock.calls.length).toBeGreaterThan(40));
    expect(onRead).toHaveBeenCalledTimes(1);

    inView = false;
    const seen = decode.mock.calls.length;
    await waitFor(() => expect(decode.mock.calls.length).toBeGreaterThan(seen + 35));
    inView = true;
    await waitFor(() => expect(onRead).toHaveBeenCalledTimes(2));
    act(() => result.current.stop());
  });

  it("lets go of a camera that finishes opening after the page closed", async () => {
    let open: (s: MediaStream) => void = () => {};
    withCamera(() => new Promise((resolve) => (open = resolve)));
    const { result, unmount } = renderHook(() => useQrCamera(vi.fn()));
    mountVideo(result);
    let starting: Promise<void> = Promise.resolve();
    act(() => {
      starting = result.current.start();
    });
    unmount();
    open(stream);
    await starting;
    expect(stopTrack).toHaveBeenCalled();
  });
});
