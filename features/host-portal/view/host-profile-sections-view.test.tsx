import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostProfileViewModel } from "../view-model/use-host-profile-view-model";
import { NotificationsTable, PreviewCard, RowList, TaxSection } from "./host-profile-sections-view";
import { DangerCard } from "./host-profile-settings-view";

describe("RowList", () => {
  it("shows each row and runs its action", async () => {
    const onRowAction = vi.fn();
    const vm = { rows: [{ label: "City", value: "Lagos", action: "Edit" }], onRowAction } as unknown as HostProfileViewModel;
    const { user } = renderWithProviders(<RowList vm={vm} />);

    expect(screen.getByText("Lagos")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(onRowAction).toHaveBeenCalledWith(expect.objectContaining({ label: "City" }));
  });
});

describe("PreviewCard", () => {
  it("shows a guest's view with initials and badges", () => {
    renderWithProviders(
      <PreviewCard preview={{ name: "Tunde Bakare", line: "Photographer", badges: ["Verified guide"], bio: "Nine years.", languages: "English" }} />,
    );
    expect(screen.getByText("TB")).toBeInTheDocument();
    expect(screen.getByText("Verified guide")).toBeInTheDocument();
    expect(screen.getByText("Speaks English")).toBeInTheDocument();
  });
});

describe("NotificationsTable", () => {
  it("toggles a box", async () => {
    const onToggle = vi.fn();
    const { user } = renderWithProviders(
      <NotificationsTable
        notifications={{
          channels: ["Email", "Push", "In-app"],
          rows: [{ key: "review_requests", label: "A review comes in", cells: [{ on: false, locked: false }, { on: false, locked: false }, { on: true, locked: false }] }],
          note: "Required booking updates stay on.",
          loading: false,
          error: null,
          saving: false,
          onToggle,
        }}
      />,
    );
    await user.click(screen.getByRole("checkbox", { name: "A review comes in, In-app" }));
    expect(onToggle).toHaveBeenCalledWith(0, 2);
  });
});

describe("TaxSection", () => {
  it("lists statements and documents", async () => {
    const onAction = vi.fn();
    const { user } = renderWithProviders(
      <TaxSection
        tax={{
          statements: [{ year: "2026, so far", sub: "₦1,046,000 earned" }],
          documents: [{ name: "Identity selfie", sub: "Uploaded", checked: true, action: "View" }],
          onAction,
        }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(onAction).toHaveBeenCalled();
    expect(screen.getByText("Checked")).toBeInTheDocument();
  });
});
