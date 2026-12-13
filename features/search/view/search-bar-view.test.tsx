import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { GUEST_TYPES } from "../view-model/use-search-bar-view-model";
import { SearchBarView } from "./search-bar-view";

describe("SearchBarView", () => {
  const defaultVm = {
    variant: "hero" as const,
    activeTab: null,
    selectedWhere: "",
    debouncedWhere: "",
    selectedWhen: "",
    draftRange: { start: null, end: null },
    whoText: "",
    guests: { adults: 0, children: 0, infants: 0 },
    totalGuests: 0,
    canSearch: false,
    isSearchingExperiences: false,
    suggestedExperiences: [],
    filteredDestinations: [],
    filteredActivities: [],
    filteredEvents: [],
    guestTypes: GUEST_TYPES,
    setActiveTab: vi.fn(),
    setWhereInput: vi.fn(),
    setWhoInput: vi.fn(),
    onSelectDestination: vi.fn(),
    onSelectActivity: vi.fn(),
    onSelectExperience: vi.fn(),
    onSelectEvent: vi.fn(),
    onPickDate: vi.fn(),
    onPickDatePreset: vi.fn(),
    onApplyDates: vi.fn(),
    onSetDates: vi.fn(),
    onClearDates: vi.fn(),
    onAnyDate: vi.fn(),
    onNavigateToDestination: vi.fn(),
    onNavigateToActivity: vi.fn(),
    onNavigateToExperience: vi.fn(),
    onNavigateToEvent: vi.fn(),
    updateGuests: vi.fn(),
    incrementGuest: vi.fn(),
    decrementGuest: vi.fn(),
    onSearch: vi.fn(),
    onClose: vi.fn(),
  };

  it("renders Where, When, Who tabs and disabled search button", () => {
    renderWithProviders(<SearchBarView {...defaultVm} />);

    expect(screen.getByLabelText("Where")).toBeInTheDocument();
    expect(screen.getByLabelText("When")).toBeInTheDocument();
    expect(screen.getByLabelText("Who")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeDisabled();
  });

  it("puts a divider between Where and When, and between When and Who", () => {
    renderWithProviders(<SearchBarView {...defaultVm} />);

    const dividers = screen.getAllByTestId("search-field-divider");
    expect(dividers).toHaveLength(2);
    const where = screen.getByLabelText("Where");
    const when = screen.getByLabelText("When");
    const who = screen.getByLabelText("Who");
    // Document order: Where, divider, When, divider, Who.
    expect(where.compareDocumentPosition(dividers[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dividers[0].compareDocumentPosition(when) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(when.compareDocumentPosition(dividers[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(dividers[1].compareDocumentPosition(who) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps its text left-aligned even inside a centred page section", () => {
    const { container } = renderWithProviders(
      <div className="text-center">
        <SearchBarView {...defaultVm} />
      </div>,
    );

    expect(container.querySelector("div.text-center > div")).toHaveClass("text-left");
  });

  it("calls setWhereInput on user typing", async () => {
    const setWhereInput = vi.fn();
    const { user } = renderWithProviders(
      <SearchBarView {...defaultVm} setWhereInput={setWhereInput} />,
    );

    const input = screen.getByPlaceholderText(/Search destinations/i);
    await user.type(input, "Lagos");
    expect(setWhereInput).toHaveBeenCalled();
  });

  it("opens the dual-date picker when activeTab is 'when', with Tonight as the first quick pick", async () => {
    const onApplyDates = vi.fn();
    const onClearDates = vi.fn();
    const onPickDatePreset = vi.fn();
    const { user } = renderWithProviders(
      <SearchBarView
        {...defaultVm}
        activeTab="when"
        draftRange={{ start: new Date(2030, 10, 12), end: new Date(2030, 10, 21) }}
        onApplyDates={onApplyDates}
        onClearDates={onClearDates}
        onPickDatePreset={onPickDatePreset}
      />,
    );

    expect(screen.getByRole("dialog", { name: "Dates" })).toBeInTheDocument();
    expect(screen.getByText("November 2030")).toBeInTheDocument();
    expect(screen.getByText("December 2030")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^(Tonight|Tomorrow|This weekend|Next 7 days|Next weekend|Any date)$/ })[0]).toHaveTextContent("Tonight");

    await user.click(screen.getByRole("button", { name: "Tomorrow" }));
    expect(onPickDatePreset).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClearDates).toHaveBeenCalled();
    await user.click(screen.getAllByRole("button", { name: /Apply/ })[0]);
    expect(onApplyDates).toHaveBeenCalled();
  });

  it("disables past days in the calendar", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2030, 5, 10));
    renderWithProviders(<SearchBarView {...defaultVm} activeTab="when" />);

    expect(screen.getAllByRole("button", { name: "5" })[0]).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "15" })[0]).toBeEnabled();
    vi.useRealTimers();
  });

  it("renders guest selectors when activeTab is 'who'", async () => {
    const incrementGuest = vi.fn();
    const { user } = renderWithProviders(
      <SearchBarView {...defaultVm} activeTab="who" incrementGuest={incrementGuest} />,
    );

    expect(screen.getByText("Adults")).toBeInTheDocument();
    expect(screen.getByText("Children")).toBeInTheDocument();

    const plusButtons = screen.getAllByRole("button", { name: "+" });
    await user.click(plusButtons[0]);
    expect(incrementGuest).toHaveBeenCalledWith("adults");
  });

  it("opens the calendar below the bar even when space is tight, scrolling the page to make room", () => {
    const originalHeight = window.innerHeight;
    Object.defineProperty(window, "innerHeight", { value: 650, configurable: true });
    const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});

    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
      top: 434,
      bottom: 500,
      left: 100,
      right: 1000,
      width: 900,
      height: 66,
      x: 100,
      y: 434,
      toJSON: () => ({}),
    }));

    renderWithProviders(<SearchBarView {...defaultVm} activeTab="when" />);

    const dialog = screen.getByRole("dialog", { name: "Dates" });
    expect(dialog.className).toContain("top-[calc(100%+8px)]");
    expect(dialog.className).not.toContain("bottom-[calc(100%+8px)]");
    expect(dialog.className).toContain("overflow-y-auto");
    // 520px wanted, 134px free below: scroll the shortfall, capped so the bar stays clear of the nav (434 - 108).
    expect(scrollBy).toHaveBeenCalledWith({ top: 326, behavior: "smooth" });

    rectSpy.mockImplementation(() => ({
      top: 120,
      bottom: 186,
      left: 100,
      right: 1000,
      width: 900,
      height: 66,
      x: 100,
      y: 120,
      toJSON: () => ({}),
    }));
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });

    expect(dialog.className).toContain("top-[calc(100%+8px)]");
    expect(dialog.style.maxHeight).toBe("448px");

    rectSpy.mockRestore();
    scrollBy.mockRestore();
    Object.defineProperty(window, "innerHeight", { value: originalHeight, configurable: true });
  });

  it("doesn't scroll when the dropdown already fits below", () => {
    const originalHeight = window.innerHeight;
    const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    const rectSpy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
      top: 120, bottom: 186, left: 100, right: 1000, width: 900, height: 66, x: 100, y: 120, toJSON: () => ({}),
    }));
    Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

    renderWithProviders(<SearchBarView {...defaultVm} activeTab="who" />);

    expect(scrollBy).not.toHaveBeenCalled();
    rectSpy.mockRestore();
    scrollBy.mockRestore();
    Object.defineProperty(window, "innerHeight", { value: originalHeight, configurable: true });
  });
});
