import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import {
  ExperienceSuggestionItem,
  SearchSuggestionList,
} from "./search-suggestion-item-view";

describe("SearchSuggestionList", () => {
  const defaultProps = {
    destinations: [{ id: "lagos", city: "Lagos, Nigeria", description: "Beaches" }],
    activities: [{ id: "food", label: "Local food", subtitle: "Eats" }],
    experiences: [
      {
        id: "exp-1",
        title: "Nike Art Gallery Deep Dive",
        city: "Lagos",
        price_from: 15000,
        currency: "NGN",
        subtitle: "Lagos · from NGN 15,000",
        fallbackImage: "/images/home/experiences/kayaking.jpg",
      },
    ],
    events: [{ id: "jazz", title: "Lagos Jazz Night", subtitle: "Lagos · Live music · from NGN 8,000" }],
    isSearchingExperiences: false,
    query: "",
    onSelectDestination: vi.fn(),
    onSelectActivity: vi.fn(),
    onSelectExperience: vi.fn(),
    onSelectEvent: vi.fn(),
  };

  it("shows an activity's category illustration, the compass when it has none, and the Events illustration for events", () => {
    const { container } = renderWithProviders(
      <SearchSuggestionList
        {...defaultProps}
        activities={[
          { id: "hiking-trails", label: "Hiking & trails", subtitle: "Walks", icon: "/images/discovery/categories/hiking-trails.png" },
          { id: "food", label: "Local food", subtitle: "Eats" },
        ]}
      />,
    );

    const hiking = screen.getByRole("button", { name: /Hiking & trails/ }).querySelector("img")!;
    expect(hiking.getAttribute("src")).toContain(encodeURIComponent("/images/discovery/categories/hiking-trails.png"));
    expect(screen.getByRole("button", { name: /Local food/ }).querySelector("svg")).toBeInTheDocument();

    const event = screen.getByRole("button", { name: /Lagos Jazz Night/ }).querySelector("img")!;
    expect(event.getAttribute("src")).toContain(encodeURIComponent("/icons/nav/events.png"));
    expect(container.querySelector(".lucide-ticket")).not.toBeInTheDocument();
  });

  it("shows destinations with the pin illustration and experiences with the Experiences illustration", () => {
    renderWithProviders(<SearchSuggestionList {...defaultProps} />);
    const art = (name: RegExp) => decodeURIComponent(screen.getByRole("button", { name }).querySelector("img")?.getAttribute("src") ?? "");

    expect(art(/Lagos, Nigeria/)).toContain("/icons/search/destination-pin.png");
    expect(art(/Nike Art Gallery Deep Dive/)).toContain("/icons/nav/experiences.png");
  });

  it("styles destinations, activities, experiences and events alike: label, 42px tile, 32px art, title and subtitle", () => {
    renderWithProviders(<SearchSuggestionList {...defaultProps} />);

    for (const label of ["Suggested Destinations", "Activities & Experiences", "Experiences", "Events"]) {
      expect(screen.getByText(label)).toHaveClass("text-[11px]", "font-bold", "uppercase");
    }
    for (const name of [/Lagos, Nigeria/, /Local food/, /Nike Art Gallery Deep Dive/, /Lagos Jazz Night/]) {
      const row = screen.getByRole("button", { name });
      const tile = row.firstElementChild!;
      expect(tile).toHaveClass("size-[42px]");
      expect(row.querySelector("img, svg")).toHaveClass(row.querySelector("img") ? "size-8" : "size-5");
      const [title, subtitle] = row.lastElementChild!.children;
      expect(title).toHaveClass("text-sm", "font-semibold");
      expect(subtitle).toHaveClass("text-xs");
    }
  });

  it("renders destinations and triggers callback on click", async () => {
    const onSelectDestination = vi.fn();
    const { user } = renderWithProviders(
      <SearchSuggestionList {...defaultProps} onSelectDestination={onSelectDestination} />,
    );

    expect(screen.getByText("Lagos, Nigeria")).toBeInTheDocument();
    await user.click(screen.getByText("Lagos, Nigeria"));
    expect(onSelectDestination).toHaveBeenCalledWith(defaultProps.destinations[0]);
  });

  it("renders activities and triggers callback on click", async () => {
    const onSelectActivity = vi.fn();
    const { user } = renderWithProviders(
      <SearchSuggestionList {...defaultProps} onSelectActivity={onSelectActivity} />,
    );

    expect(screen.getByText("Local food")).toBeInTheDocument();
    await user.click(screen.getByText("Local food"));
    expect(onSelectActivity).toHaveBeenCalledWith(defaultProps.activities[0]);
  });

  it("renders events after experiences and triggers callback on click", async () => {
    const onSelectEvent = vi.fn();
    const { user } = renderWithProviders(<SearchSuggestionList {...defaultProps} onSelectEvent={onSelectEvent} />);

    const headings = screen.getAllByText(/^(Suggested Destinations|Activities & Experiences|Experiences|Events)$/).map((h) => h.textContent);
    expect(headings).toEqual(["Suggested Destinations", "Activities & Experiences", "Experiences", "Events"]);
    expect(screen.getByText("Lagos · Live music · from NGN 8,000")).toBeInTheDocument();
    await user.click(screen.getByText("Lagos Jazz Night"));
    expect(onSelectEvent).toHaveBeenCalledWith(defaultProps.events[0]);
  });

  it("renders experiences and triggers callback on click", async () => {
    const onSelectExperience = vi.fn();
    const { user } = renderWithProviders(
      <SearchSuggestionList {...defaultProps} onSelectExperience={onSelectExperience} />,
    );

    expect(screen.getByText("Nike Art Gallery Deep Dive")).toBeInTheDocument();
    await user.click(screen.getByText("Nike Art Gallery Deep Dive"));
    expect(onSelectExperience).toHaveBeenCalledWith(defaultProps.experiences[0]);
  });

  it("shows searching indicator when waiting for query", () => {
    renderWithProviders(
      <SearchSuggestionList
        {...defaultProps}
        experiences={[]}
        isSearchingExperiences={true}
        query="Nike"
      />,
    );

    expect(screen.getByText(/Searching experiences/i)).toBeInTheDocument();
  });

  it("shows empty state when no items match", () => {
    renderWithProviders(
      <SearchSuggestionList
        {...defaultProps}
        destinations={[]}
        activities={[]}
        experiences={[]}
        events={[]}
        query="Nonexistent"
      />,
    );

    expect(screen.getByText(/No destinations, activities or experiences found/i)).toBeInTheDocument();
  });
});

describe("ExperienceSuggestionItem", () => {
  it("renders experience with the subtitle it is given and handles selection", async () => {
    const onSelect = vi.fn();
    const exp = {
      id: "exp-42",
      title: "Lekki Conservation Walk",
      city: "Lagos",
      price_from: 8000,
      currency: "NGN",
      subtitle: "Lagos · from NGN 8,000",
      fallbackImage: "/images/home/experiences/kayaking.jpg",
    };

    const { user } = renderWithProviders(
      <ExperienceSuggestionItem experience={exp} onSelect={onSelect} />,
    );

    expect(screen.getByText("Lekki Conservation Walk")).toBeInTheDocument();
    expect(screen.getByText("Lagos · from NGN 8,000")).toBeInTheDocument();

    await user.click(screen.getByRole("button"));
    expect(onSelect).toHaveBeenCalledWith(exp);
  });
});
