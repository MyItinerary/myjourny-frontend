import { useCallback, useEffect, useRef, useState } from "react";

export type CameraState = "off" | "starting" | "on" | "blocked" | "unsupported";

type Decode = (data: Uint8ClampedArray, width: number, height: number) => { data: string } | null;

// Frames in a row with no QR before a code counts as gone from view.
const FRAMES_UNTIL_GONE = 30;

/** The phone's back camera, read for QR codes. `onRead` gets a code's text
 * once while it stays in view, and again only after it has left the frame;
 * the camera keeps running so the guide can scan the next guest. jsQR loads
 * only when the camera starts. */
export function useQrCamera(onRead: (text: string) => void) {
  const [state, setState] = useState<CameraState>("off");
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const frame = useRef<number | null>(null);
  const last = useRef<{ text: string; missed: number } | null>(null);
  // Bumped by every start and stop, so a start that's overtaken lets go of its camera.
  const attempt = useRef(0);
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  }, [onRead]);

  const stop = useCallback(() => {
    attempt.current += 1;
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
    const mine = ++attempt.current;
    setState("starting");
    try {
      const [media, jsqr] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }),
        import("jsqr"),
      ]);
      const decode = jsqr.default as unknown as Decode;
      const el = video.current;
      // Stopped, restarted or closed while the camera was opening.
      if (attempt.current !== mine || !el) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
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
          const text = decode(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data;
          if (text && text !== last.current?.text) {
            last.current = { text, missed: 0 };
            read.current(text);
          } else if (text) {
            last.current!.missed = 0;
          } else if (last.current && ++last.current.missed >= FRAMES_UNTIL_GONE) {
            last.current = null;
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
