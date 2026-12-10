import { useState } from "react";

import { apiErrorMessage } from "@/lib/api-error";

import { useCheckIn } from "../model/check-in-api";
import { toHostBooking } from "../model/guide-bookings";
import { HOST_PORTAL_BASE } from "../model/nav";
import { ticketFromText, tidyCode } from "../model/ticket-scan";
import { type CameraState, useQrCamera } from "./use-qr-camera";
import { useToday } from "./use-today";

export type ScanResult =
  | { kind: "in"; name: string; line: string; guests: string; bookingHref: string }
  | { kind: "problem"; message: string };

export type HostScanViewModel = {
  camera: CameraState;
  attachVideo: (el: HTMLVideoElement | null) => void;
  onStartCamera: () => void;
  onStopCamera: () => void;
  code: string;
  onCodeChange: (typed: string) => void;
  canCheckCode: boolean;
  onCheckCode: () => void;
  checking: boolean;
  result: ScanResult | null;
  onDismiss: () => void;
  backHref: string;
};

const NOT_A_TICKET = "That isn't a MyJourny ticket. Ask the guest for their booking code instead.";

export function useHostScanViewModel(): HostScanViewModel {
  const today = useToday() ?? "";
  const checkIn = useCheckIn();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);

  const submit = (text: string) => {
    const lookup = ticketFromText(text);
    if (!lookup) {
      setResult({ kind: "problem", message: NOT_A_TICKET });
      return;
    }
    if (checkIn.isPending) return;
    checkIn.mutate(lookup, {
      onSuccess: (booking) => {
        const b = toHostBooking(booking, today);
        setCode("");
        setResult({
          kind: "in",
          name: b.name,
          line: b.line,
          guests: `${b.guests} ${b.guests === 1 ? "guest" : "guests"}`,
          bookingHref: `${HOST_PORTAL_BASE}/bookings?booking=${b.id}`,
        });
      },
      onError: (error) => setResult({ kind: "problem", message: apiErrorMessage(error, "We couldn't check this ticket. Try again.") }),
    });
  };

  const camera = useQrCamera(submit);

  return {
    camera: camera.state,
    attachVideo: camera.attachVideo,
    onStartCamera: () => void camera.start(),
    onStopCamera: camera.stop,
    code,
    onCodeChange: (typed) => setCode(tidyCode(typed)),
    canCheckCode: code.length === 8 && !checkIn.isPending,
    onCheckCode: () => submit(code),
    checking: checkIn.isPending,
    result,
    onDismiss: () => setResult(null),
    backHref: `${HOST_PORTAL_BASE}/bookings`,
  };
}
