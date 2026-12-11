import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import type { HostProfileViewModel } from "../view-model/use-host-profile-view-model";
import { HostProfileView } from "./host-profile-view";

const vm = (over: Partial<HostProfileViewModel> = {}): HostProfileViewModel => ({
  header: { title: "Your profile", subtitle: "", actions: [] },
  nav: [
    { key: "personal", label: "Personal information", icon: "person", active: true, badge: null },
    { key: "verify", label: "Verification", icon: "shield", active: false, badge: "1 left" },
    { key: "notify", label: "Notifications", icon: "bell", active: false, badge: null },
  ],
  onPane: vi.fn(),
  pane: "personal",
  title: "Personal information",
  subtitle: "Only you and MyJourny see this.",
  rows: [
    { label: "Legal name", value: "Tunde Oluwaseun Bakare", action: "Edit" },
    { label: "Home address", value: "Not provided", action: "Add", muted: true, help: "Never shown to guests." },
    { label: "Identity", value: "NIN checked", action: "View", chip: { text: "Verified", kind: "Live" } },
  ],
  onRowAction: vi.fn(),
  preview: null,
  profileForm: null,
  verification: null,
  notifications: null,
  payouts: null,
  tax: null,
  danger: null,
  passwordDialog: {
    open: false,
    values: { current: "", next: "", confirm: "" },
    errors: {},
    minLength: 10,
    canSave: false,
    saving: false,
    onChange: vi.fn(),
    onBlur: vi.fn(),
    onSave: vi.fn(),
    onClose: vi.fn(),
  },
  ...over,
});

describe("HostProfileView, the panes and rows", () => {
  it("lists the panes with the current one marked and a badge", async () => {
    const props = vm();
    const { user } = renderWithProviders(<HostProfileView vm={props} />);

    expect(screen.getByRole("button", { name: "Personal information" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("1 left")).toHaveClass("text-[#B4760A]");
    await user.click(screen.getByRole("button", { name: /Verification/ }));
    expect(props.onPane).toHaveBeenCalledWith("verify");
  });

  it("shows the heading, and each row with its chip, help and action", async () => {
    const props = vm();
    const { user } = renderWithProviders(<HostProfileView vm={props} />);

    expect(screen.getByRole("heading", { name: "Personal information" })).toBeInTheDocument();
    expect(screen.getByText("Only you and MyJourny see this.")).toBeInTheDocument();
    expect(screen.getByText("Tunde Oluwaseun Bakare")).toHaveClass("text-[#6F6B72]");
    expect(screen.getByText("Not provided")).toHaveClass("text-[#A09DA3]");
    expect(screen.getByText("Never shown to guests.")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toHaveClass("text-[#0CBA65]");

    await user.click(screen.getAllByRole("button", { name: "Edit" })[0]);
    expect(props.onRowAction).toHaveBeenCalledWith(expect.objectContaining({ label: "Legal name" }));
  });
});

describe("HostProfileView, a guest's view of you", () => {
  it("previews the public profile", () => {
    renderWithProviders(
      <HostProfileView
        vm={vm({
          preview: {
            name: "Tunde Bakare",
            line: "Photographer · Lagos",
            badges: ["Verified host", "Replies in an hour"],
            bio: "Nine years on the island.",
            languages: "English and Yoruba",
          },
        })}
      />,
    );
    expect(screen.getByText("What a guest sees")).toBeInTheDocument();
    expect(screen.getByText("Verified host")).toHaveClass("text-[#0CBA65]");
    expect(screen.getByText("Replies in an hour")).toHaveClass("text-[#6F6B72]");
    expect(screen.getByText("Nine years on the island.")).toBeInTheDocument();
    expect(screen.getByText("Speaks English and Yoruba")).toBeInTheDocument();
  });

  it("leaves out the badges when there are none", () => {
    renderWithProviders(
      <HostProfileView vm={vm({ preview: { name: "Your name", line: "Your trade", badges: [], bio: "A few lines.", languages: "the languages you add" } })} />,
    );
    expect(screen.queryByText("Verified host")).not.toBeInTheDocument();
  });
});

describe("HostProfileView, notifications", () => {
  const notifications = {
    channels: ["Email", "Push", "In-app"],
    rows: [
      { key: "booking_confirmations" as const, label: "Booking confirmations", cells: [{ on: true, locked: true }, { on: true, locked: true }, { on: true, locked: true }] },
      { key: "review_requests" as const, label: "Review requests", cells: [{ on: false, locked: false }, { on: true, locked: false }, { on: true, locked: false }] },
    ],
    note: "Booking confirmations and cancellation or refund updates stay on.",
    loading: false,
    error: null,
    saving: false,
    onToggle: vi.fn(),
  };

  it("shows a box per channel, with the locked one greyed", async () => {
    const { user } = renderWithProviders(<HostProfileView vm={vm({ rows: [], notifications })} />);

    for (const channel of notifications.channels) expect(screen.getByText(channel)).toBeInTheDocument();
    expect(screen.getByText("Booking confirmations and cancellation or refund updates stay on.")).toBeInTheDocument();
    const locked = screen.getByRole("checkbox", { name: "Booking confirmations, Email" });
    expect(locked).toHaveAttribute("aria-disabled", "true");
    expect(locked).toHaveClass("bg-[#BDBDBD]");

    await user.click(screen.getByRole("checkbox", { name: "Review requests, In-app" }));
    expect(notifications.onToggle).toHaveBeenCalledWith(1, 2);
  });

  it("shows the account details the editor doesn't cover beside it", () => {
    renderWithProviders(<HostProfileView vm={vm({
      profileForm: { loading: false, error: null, fields: [{ key: "city", label: "City", value: "Lagos" }], saving: false, onChange: vi.fn(), onSave: vi.fn() },
    })} />);

    expect(screen.getByRole("textbox", { name: "City" })).toHaveValue("Lagos");
    expect(screen.getByText("Tunde Oluwaseun Bakare")).toBeInTheDocument();
  });

  it("shows no empty row list when a pane has no rows", () => {
    const { container } = renderWithProviders(<HostProfileView vm={vm({ rows: [] })} />);
    expect(container).not.toHaveTextContent("Legal name");
  });

  it("renders the profile editor and sends field edits through its callbacks", async () => {
    const onChange = vi.fn();
    const onSave = vi.fn();
    const { user } = renderWithProviders(<HostProfileView vm={vm({
      profileForm: {
        loading: false,
        error: null,
        fields: [{ key: "display_name", label: "Display name", value: "Tunde Ade" }],
        saving: false,
        onChange,
        onSave,
      },
    })} />);

    fireEvent.change(screen.getByRole("textbox", { name: "Display name" }), { target: { value: "Tunde A." } });
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onChange).toHaveBeenLastCalledWith("display_name", "Tunde A.");
    expect(onSave).toHaveBeenCalled();
  });

  it("shows verification status and reviewer notes", () => {
    renderWithProviders(<HostProfileView vm={vm({
      pane: "verify",
      verification: {
        loading: false,
        error: null,
        status: "rejected",
        notes: "Please upload a clearer image.",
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
      },
    })} />);

    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByText("Submitted 20 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("Please upload a clearer image.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resubmit for review" })).toBeDisabled();
  });
});

describe("HostProfileView, payouts", () => {
  it("shows bank verification, Stripe onboarding, and payout history controls", async () => {
    const onBankChange = vi.fn();
    const onAccountNumberChange = vi.fn();
    const onConfirmNameChange = vi.fn();
    const onVerify = vi.fn();
    const onSave = vi.fn();
    const onStripeSetup = vi.fn();
    const onRefreshAccount = vi.fn();
    const { user } = renderWithProviders(
      <HostProfileView
        vm={vm({
          rows: [],
          payouts: {
            account: { paystackConnected: false, stripeConnected: true, stripeReady: false },
            accountLoading: false,
            accountError: null,
            banks: [{ name: "Example Bank", code: "000" }],
            banksLoading: false,
            banksError: null,
            bankCode: "000",
            accountNumber: "0123456789",
            resolvedName: "Ada Okafor",
            confirmedName: true,
            formError: null,
            verifying: false,
            saving: false,
            startingStripe: false,
            history: [{ id: "payout-1", date: "28 Nov 2026", experience: "Lagos art tour", currency: "NGN", amount: "₦3,000" }],
            historyLoading: false,
            historyError: null,
            onBankChange,
            onAccountNumberChange,
            onConfirmNameChange,
            onRetryBanks: vi.fn(),
            onVerify,
            onSave,
            onStripeSetup,
            onRefreshAccount,
          },
        })}
      />,
    );

    expect(screen.getByLabelText("Bank")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Example Bank" })).toBeInTheDocument();
    expect(screen.getByText(/Verified account name:/)).toBeInTheDocument();
    expect(screen.getByText("Setup pending")).toBeInTheDocument();
    expect(screen.getByText("Lagos art tour")).toBeInTheDocument();
    expect(screen.getByText("NGN")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Verify account" }));
    await user.click(screen.getByRole("button", { name: "Save bank account" }));
    await user.click(screen.getByRole("button", { name: "Check status" }));
    await user.click(screen.getByRole("button", { name: "Continue Stripe setup" }));
    expect(onVerify).toHaveBeenCalled();
    expect(onSave).toHaveBeenCalled();
    expect(onRefreshAccount).toHaveBeenCalled();
    expect(onStripeSetup).toHaveBeenCalled();
  });
});

describe("HostProfileView, tax and documents", () => {
  it("lists statements and what was sent, checked or not", async () => {
    const onAction = vi.fn();
    const { user } = renderWithProviders(
      <HostProfileView
        vm={vm({
          rows: [],
          tax: {
            statements: [{ year: "2026, so far", sub: "₦1,046,000 earned" }],
            documents: [
              { name: "National identity number", sub: "Uploaded", checked: true, action: "View" },
              { name: "CAC certificate", sub: "Optional", checked: false, action: "Upload" },
            ],
            onAction,
          },
        })}
      />,
    );

    expect(screen.getByText("Yearly statements")).toBeInTheDocument();
    expect(screen.getByText("Checked")).toHaveClass("text-[#0CBA65]");
    expect(screen.getByText("Not sent")).toHaveClass("text-[#6F6B72]");
    await user.click(screen.getByRole("button", { name: "Download" }));
    await user.click(screen.getByRole("button", { name: "Upload" }));
    expect(onAction).toHaveBeenCalledTimes(2);
  });
});

describe("HostProfileView, closing the account", () => {
  it("says what stands in the way and offers to start", async () => {
    const onStart = vi.fn();
    const { user } = renderWithProviders(
      <HostProfileView vm={vm({ rows: [], danger: { text: "You have 4 bookings still to come.", onStart } })} />,
    );

    const card = screen.getByText("Close your account").closest("section")!;
    expect(within(card).getByText("You have 4 bookings still to come.")).toBeInTheDocument();
    await user.click(within(card).getByRole("button", { name: "Start closing my account" }));
    expect(onStart).toHaveBeenCalled();
  });
});
