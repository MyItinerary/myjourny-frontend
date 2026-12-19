import Link from "next/link";

import type { HostScanViewModel } from "../view-model/use-host-scan-view-model";

const BUTTON = "h-[42px] cursor-pointer rounded-full px-5 text-[13.5px] font-medium disabled:cursor-default disabled:opacity-50";

const CAMERA_NOTE: Record<HostScanViewModel["camera"], string | null> = {
  off: null,
  starting: "Opening the camera…",
  on: "Point the camera at the guest's ticket QR.",
  blocked: "We can't use the camera. Allow camera access for this site, or type the booking code below.",
  unsupported: "This browser can't open the camera. Type the booking code below.",
};

// Its own component, so the view model is never treated as a ref holder.
function CameraVideo({ attach }: { attach: (el: HTMLVideoElement | null) => void }) {
  return <video ref={attach} muted playsInline aria-label="Camera view" className="aspect-square w-full object-cover" />;
}

/** Scan a guest's ticket at the meeting point, or type their booking code. */
export function HostScanView({ vm }: { vm: HostScanViewModel }) {
  const live = vm.camera === "on" || vm.camera === "starting";
  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 lg:p-10">
      <div className="mx-auto flex max-w-[480px] flex-col gap-6">
        <div>
          <Link href={vm.backHref} className="text-[13px] font-medium text-[#6F6B72] hover:text-[#333134]">
            ← Bookings
          </Link>
          <h1 className="mt-2 font-heading text-[28px] font-extrabold text-[#333134]">Scan tickets</h1>
          <p className="mt-1 text-[14px] leading-[1.55] text-pretty text-[#6F6B72]">
            Check guests in as they arrive. Their ticket is on their booking page and in their confirmation email.
          </p>
        </div>

        {vm.result && (
          <div
            role="status"
            className={
              vm.result.kind === "in"
                ? "rounded-2xl bg-[#ECF8EF] p-4 shadow-[inset_0_0_0_1px_#BFE5C8]"
                : "rounded-2xl bg-[#FFF1F2] p-4 shadow-[inset_0_0_0_1px_#FACDD3]"
            }
          >
            {vm.result.kind === "in" ? (
              <>
                <p className="text-[15px] font-semibold text-[#1F6B34]">{vm.result.name} is checked in</p>
                <p className="mt-1 text-[13px] text-[#333134]">
                  {vm.result.line} · {vm.result.guests}
                </p>
                <Link href={vm.result.bookingHref} className="mt-2 inline-block text-[13px] font-medium text-[#1F6B34] underline">
                  See the booking
                </Link>
              </>
            ) : (
              <p className="text-[14px] text-[#B4001F]">{vm.result.message}</p>
            )}
            <button type="button" onClick={vm.onDismiss} className="mt-3 block cursor-pointer text-[13px] font-medium text-[#333134]">
              Scan the next guest
            </button>
          </div>
        )}

        <section aria-label="Camera" className="flex flex-col gap-3">
          <div className={live ? "overflow-hidden rounded-2xl bg-black" : "hidden"}>
            <CameraVideo attach={vm.attachVideo} />
          </div>
          {CAMERA_NOTE[vm.camera] && <p className="text-[13px] leading-[1.5] text-[#6F6B72]">{CAMERA_NOTE[vm.camera]}</p>}
          {live ? (
            <button type="button" onClick={vm.onStopCamera} className={`${BUTTON} self-start bg-white text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7]`}>
              Stop the camera
            </button>
          ) : (
            <button type="button" onClick={vm.onStartCamera} className={`${BUTTON} self-start bg-[#F5032D] text-white`}>
              Scan with the camera
            </button>
          )}
        </section>

        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (vm.canCheckCode) vm.onCheckCode();
          }}
        >
          <label htmlFor="booking-code" className="text-[13px] font-medium text-[#333134]">
            Or type their booking code
          </label>
          <div className="flex gap-2">
            <input
              id="booking-code"
              value={vm.code}
              onChange={(e) => vm.onCodeChange(e.target.value)}
              placeholder="AB12CD34"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="h-[42px] min-w-0 flex-1 rounded-full bg-white px-4 font-mono text-[15px] tracking-[0.12em] text-[#333134] shadow-[inset_0_0_0_1px_#E7E7E7] outline-none focus:shadow-[inset_0_0_0_1.5px_#333134]"
            />
            <button type="submit" disabled={!vm.canCheckCode} className={`${BUTTON} bg-[#333134] text-white`}>
              {vm.checking ? "Checking…" : "Check in"}
            </button>
          </div>
          <p className="text-[12.5px] text-[#6F6B72]">8 letters and numbers, under the QR on their ticket.</p>
        </form>
      </div>
    </div>
  );
}
