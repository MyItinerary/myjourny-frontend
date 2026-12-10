import { useCallback, useEffect, useRef, useState } from "react";

export type CameraState = "off" | "starting" | "on" | "blocked" | "unsupported";

type Decode = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;

/** The phone's back camera, read for QR codes. `onRead` gets each code's
 * text once; the camera keeps running so the guide can scan the next guest.
 * jsQR loads only when the camera starts. */
export function useQrCamera(onRead: (text: string) => void) {
  const [state, setState] = useState<CameraState>("off");
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const frame = useRef<number | null>(null);
  const last = useRef<{ text: string; at: number } | null>(null);
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  }, [onRead]);

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setState((s) => (s === "on" || s === "starting" ? "off" : s));
  }, []);

  const start = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    setState("starting");
    try {
      const [media, jsqr] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }),
        import("jsqr"),
      ]);
      const decode = jsqr.default as unknown as Decode;
      stream.current = media;
      const el = video.current;
      if (!el) return;
      el.srcObject = media;
      await el.play().catch(() => undefined);
      setState("on");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const tick = () => {
        if (!stream.current) return;
        if (ctx && el.videoWidth) {
          canvas.width = el.videoWidth;
          canvas.height = el.videoHeight;
          ctx.drawImage(el, 0, 0);
          const found = decode(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          const now = Date.now();
          // The same code stays in view for a while; read it once every few seconds at most.
          if (found?.data && !(last.current?.text === found.data && now - last.current.at < 4000)) {
            last.current = { text: found.data, at: now };
            read.current(found.data);
          }
        }
        frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    } catch {
      stop();
      setState("blocked");
    }
  }, [stop]);

  useEffect(() => stop, [stop]);

  // A callback, not the ref itself, so views never touch a ref while rendering.
  const attachVideo = useCallback((el: HTMLVideoElement | null) => {
    video.current = el;
  }, []);

  return { state, attachVideo, start, stop };
}
