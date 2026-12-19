import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { HostListingBuilderViewModel } from "../view-model/use-host-listing-builder-view-model";
import { LocationPicker } from "./host-builder-location-view";

type Place = HostListingBuilderViewModel["place"];

const place = (over: Partial<Place> = {}): Place => ({
  query: "",
  country: "Nigeria",
  countries: ["Nigeria", "Ghana"],
  onCountry: vi.fn(),
  open: false,
  results: [],
  noMatch: false,
  selected: [],
  full: false,
  maxLocations: 10,
  suggestions: [],
  needsPin: false,
  onQuery: vi.fn(),
  onOpen: vi.fn(),
  onClose: vi.fn(),
  onToggle: vi.fn(),
  onUseTyped: vi.fn(),
  ...over,
});

describe("LocationPicker", () => {
  it("lists search results with a checkbox each, marking the ones already picked", async () => {
    const onToggle = vi.fn();
    const result = { placeId: "p1", name: "Freedom Park", area: "Lagos Island", picked: true };
    render(<LocationPicker place={place({ query: "free", open: true, results: [result, { ...result, placeId: "p2", name: "Freedom Square", picked: false }], onToggle })} />);

    const list = screen.getByRole("listbox", { name: "Search results" });
    expect(within(list).getByRole("option", { name: /Freedom Park/ })).toHaveAttribute("aria-selected", "true");
    expect(within(list).getByRole("option", { name: /Freedom Square/ })).toHaveAttribute("aria-selected", "false");

    await userEvent.click(within(list).getByRole("option", { name: /Freedom Square/ }));
    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ name: "Freedom Square" }));
  });

  it("closes the results when focus leaves the search, not when it moves into the list", () => {
    const onClose = vi.fn();
    const result = { placeId: "p1", name: "Freedom Park", area: "", picked: false };
    render(<LocationPicker place={place({ query: "free", open: true, results: [result], onClose })} />);
    const input = screen.getByLabelText("Locations");
    const option = screen.getByRole("option", { name: /Freedom Park/ });

    fireEvent.blur(input, { relatedTarget: option });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.blur(input, { relatedTarget: document.body });
    expect(onClose).toHaveBeenCalled();
  });

  it("numbers the locations picked, main meeting point first, with remove and make-main buttons, and the suggestions below", async () => {
    const onRemove = vi.fn();
    const onMakeMain = vi.fn();
    const onPick = vi.fn();
    render(
      <LocationPicker
        place={place({
          selected: [
            { key: "a", number: 1, name: "Lekki Phase 1", pinned: true, main: true, onRemove, onMakeMain: null },
            { key: "b", number: 2, name: "the old fig tree", pinned: false, main: false, onRemove: vi.fn(), onMakeMain: null },
            { key: "c", number: 3, name: "Freedom Park", pinned: true, main: false, onRemove: vi.fn(), onMakeMain },
          ],
          suggestions: [{ key: "Abeokuta", name: "Abeokuta", onPick }],
          needsPin: false,
        })}
      />,
    );

    const yours = screen.getByRole("list", { name: "Your locations" });
    expect(yours.tagName).toBe("OL");
    const rows = within(yours).getAllByRole("listitem");
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^1Lekki Phase 1Main meeting point/),
      expect.stringMatching(/^2the old fig treenot on the map/),
      expect.stringMatching(/^3Freedom ParkMake main/),
    ]);
    expect(within(rows[0]).queryByRole("button", { name: /Make .* the main meeting point/ })).not.toBeInTheDocument();
    await userEvent.click(within(yours).getByRole("button", { name: "Make Freedom Park the main meeting point" }));
    expect(onMakeMain).toHaveBeenCalled();
    await userEvent.click(within(yours).getByRole("button", { name: "Remove Lekki Phase 1" }));
    expect(onRemove).toHaveBeenCalled();

    expect(screen.getByText("Suggestions")).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole("group", { name: "Suggestions" })).getByRole("button", { name: "Abeokuta" }));
    expect(onPick).toHaveBeenCalled();
  });

  it("stops the search and the suggestions once a listing has as many places as it can take", () => {
    render(<LocationPicker place={place({ full: true, suggestions: [{ key: "Abeokuta", name: "Abeokuta", onPick: vi.fn() }] })} />);
    expect(screen.getByLabelText("Locations")).toBeDisabled();
    expect(screen.getByText(/You've added 10 places, the most a listing can have/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Suggestions" })).not.toBeInTheDocument();
  });

  it("offers to use what was typed when nothing matches", async () => {
    const onUseTyped = vi.fn();
    render(<LocationPicker place={place({ query: "old fig", open: true, noMatch: true, onUseTyped })} />);
    await userEvent.click(screen.getByRole("button", { name: /Use .old fig. anyway/ }));
    expect(onUseTyped).toHaveBeenCalled();
  });

  it("warns when none of the locations is on the map", () => {
    render(<LocationPicker place={place({ needsPin: true })} />);
    expect(screen.getByText(/None of these are on the map yet/)).toBeInTheDocument();
  });

  it("offers a country and says which one was picked", async () => {
    const onCountry = vi.fn();
    render(<LocationPicker place={place({ onCountry })} />);
    expect(screen.getByRole("combobox", { name: "Country" })).toHaveValue("Nigeria");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Country" }), "Ghana");
    expect(onCountry).toHaveBeenCalledWith("Ghana");
  });
});
