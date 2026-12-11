import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { DangerCard, ProfileEditor, VerificationSection } from "./host-profile-settings-view";

describe("ProfileEditor", () => {
  it("shows profile fields and saves edits", async () => {
    const onChange = vi.fn();
    const onSave = vi.fn();
    const { user } = renderWithProviders(
      <ProfileEditor editor={{
        loading: false,
        error: null,
        fields: [{ key: "headline", label: "Headline", value: "Lagos guide" }],
        saving: false,
        onChange,
        onSave,
      }} />,
    );

    fireEvent.change(screen.getByRole("textbox", { name: "Headline" }), { target: { value: "Local guide" } });
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onChange).toHaveBeenLastCalledWith("headline", "Local guide");
    expect(onSave).toHaveBeenCalled();
  });
});

describe("VerificationSection", () => {
  it("shows verification status and reviewer notes", () => {
    renderWithProviders(
      <VerificationSection verification={{
        loading: false,
        error: null,
        status: "rejected",
        notes: "Please submit a clearer document.",
        submittedOn: "20 Nov 2026",
        documentType: "passport",
        documentNumber: "",
        formError: null,
        saving: false,
        canSubmit: false,
        onDocumentTypeChange: vi.fn(),
        onDocumentNumberChange: vi.fn(),
        onDocumentFile: vi.fn(),
        documentFile: null,
        uploading: false,
        onSubmit: vi.fn(),
      }} />,
    );

    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByText("Submitted 20 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("Please submit a clearer document.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resubmit for review" })).toBeDisabled();
  });
});

describe("VerificationSection's document upload", () => {
  const verification = {
    loading: false, error: null, status: null, notes: null, submittedOn: null, documentType: "passport", documentNumber: "",
    documentFile: null, uploading: false, formError: null, saving: false, canSubmit: false,
    onDocumentTypeChange: vi.fn(), onDocumentNumberChange: vi.fn(), onDocumentFile: vi.fn(), onSubmit: vi.fn(),
  };

  it("hands over the file the host picks", async () => {
    const onDocumentFile = vi.fn();
    const { user } = renderWithProviders(<VerificationSection verification={{ ...verification, onDocumentFile }} />);
    const file = new File(["id"], "passport.pdf", { type: "application/pdf" });

    await user.upload(screen.getByLabelText("Photo or scan of the document"), file);

    expect(onDocumentFile).toHaveBeenCalledWith(file);
  });

  it("says when the file is uploading, then ready to send", () => {
    const { rerender } = renderWithProviders(<VerificationSection verification={{ ...verification, uploading: true }} />);
    expect(screen.getByText("Uploading…")).toBeInTheDocument();

    rerender(<VerificationSection verification={{ ...verification, documentFile: "passport.pdf" }} />);
    expect(screen.getByText("passport.pdf is ready to send.")).toBeInTheDocument();
  });
});

describe("DangerCard", () => {
  it("offers to start closing the account", async () => {
    const onStart = vi.fn();
    const { user } = renderWithProviders(<DangerCard danger={{ text: "Nothing stands in the way.", onStart }} />);

    await user.click(screen.getByRole("button", { name: "Start closing my account" }));
    expect(onStart).toHaveBeenCalled();
  });
});
