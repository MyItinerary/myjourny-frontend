import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostScanViewModel } from "../view-model/use-host-scan-view-model";
import { HostScanView } from "./host-scan-view";

const vm = (over: Partial<HostScanViewModel> = {}): HostScanViewModel => ({
  camera: "off",
  attachVideo: vi.fn(),
  onStartCamera: vi.fn(),
  onStopCamera: vi.fn(),
  code: "",
  onCodeChange: vi.fn(),
  canCheckCode: false,
  onCheckCode: vi.fn(),
  checking: false,
  result: null,
  onDismiss: vi.fn(),
  backHref: "/host/dashboard/bookings",
  ...over,
});

describe("HostScanView", () => {
  it("offers the camera and a booking code box", async () => {
    const props = vm();
    const { user } = renderWithProviders(<HostScanView vm={props} />);
    expect(screen.getByRole("heading", { name: "Scan tickets" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Scan with the camera" }));
    expect(props.onStartCamera).toHaveBeenCalled();
    await user.type(screen.getByLabelText("Or type their booking code"), "a");
    expect(props.onCodeChange).toHaveBeenCalledWith("a");
    expect(screen.getByRole("button", { name: "Check in" })).toBeDisabled();
  });

  it("checks a full code in with the button or Enter", async () => {
    const props = vm({ code: "AB12CD34", canCheckCode: true });
    const { user } = renderWithProviders(<HostScanView vm={props} />);
    await user.click(screen.getByRole("button", { name: "Check in" }));
    await user.type(screen.getByLabelText("Or type their booking code"), "{Enter}");
    expect(props.onCheckCode).toHaveBeenCalledTimes(2);
  });

  it("shows the camera while it runs, with a way to stop it", async () => {
    const props = vm({ camera: "on" });
    const { user } = renderWithProviders(<HostScanView vm={props} />);
    expect(screen.getByLabelText("Camera view")).toBeInTheDocument();
    expect(screen.getByText("Point the camera at the guest's ticket QR.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Stop the camera" }));
    expect(props.onStopCamera).toHaveBeenCalled();
  });

  it("explains a blocked camera", () => {
    renderWithProviders(<HostScanView vm={vm({ camera: "blocked" })} />);
    expect(screen.getByText(/Allow camera access for this site/)).toBeInTheDocument();
  });

  it("says who was checked in, and moves on to the next guest", async () => {
    const props = vm({ result: { kind: "in", name: "Amaka Eze", line: "Lagoon kayak · 10 Dec, 07:30", guests: "2 guests", bookingHref: "/host/dashboard/bookings?booking=b1" } });
    const { user } = renderWithProviders(<HostScanView vm={props} />);
    expect(screen.getByRole("status")).toHaveTextContent("Amaka Eze is checked in");
    expect(screen.getByRole("link", { name: "See the booking" })).toHaveAttribute("href", "/host/dashboard/bookings?booking=b1");
    await user.click(screen.getByRole("button", { name: "Scan the next guest" }));
    expect(props.onDismiss).toHaveBeenCalled();
  });

  it("shows why a ticket was turned away", () => {
    renderWithProviders(<HostScanView vm={vm({ result: { kind: "problem", message: "This guest is already checked in." } })} />);
    expect(screen.getByRole("status")).toHaveTextContent("This guest is already checked in.");
  });
});
