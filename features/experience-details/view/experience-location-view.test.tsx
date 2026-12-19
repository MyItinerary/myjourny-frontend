import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { ExperienceLocationView } from "./experience-location-view";

describe("ExperienceLocationView", () => {
  it("shows a real map of the area and says the exact spot comes after booking", () => {
    renderWithProviders(
      <ExperienceLocationView
        location={{ mode: "approximate", label: "Lagos, Nigeria", embedUrl: "https://www.google.com/maps/embed/v1/view?key=k&center=6.5,3.39" }}
      />,
    );
    expect(screen.getByTitle("Map of Lagos, Nigeria")).toHaveAttribute(
      "src",
      "https://www.google.com/maps/embed/v1/view?key=k&center=6.5,3.39",
    );
    expect(screen.getByText(/general area.*Exact meeting point shared after booking/)).toBeInTheDocument();
  });

  it("gives a booked traveller the exact pin, instructions and directions", () => {
    renderWithProviders(
      <ExperienceLocationView
        heading="Where to meet"
        location={{
          mode: "exact",
          label: "Lagos, Nigeria",
          latitude: 6.49,
          longitude: 3.39,
          instructions: "Blue gate at the jetty",
          embedUrl: "https://www.google.com/maps/embed/v1/place?key=k&q=6.49,3.39",
          directionsUrl: "https://www.google.com/maps/dir/?api=1&destination=6.49,3.39",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Where to meet" })).toBeInTheDocument();
    expect(screen.getByTitle("Meeting point map")).toBeInTheDocument();
    expect(screen.getByText("Blue gate at the jetty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get directions" })).toHaveAttribute(
      "href",
      "https://www.google.com/maps/dir/?api=1&destination=6.49,3.39",
    );
    expect(screen.queryByText(/shared after booking/)).not.toBeInTheDocument();
  });

  it("shows only the map when the page lists the details itself", () => {
    renderWithProviders(
      <ExperienceLocationView
        heading="Where to meet"
        mapOnly
        location={{
          mode: "exact",
          label: "Lagos, Nigeria",
          latitude: 6.49,
          longitude: 3.39,
          instructions: "Blue gate at the jetty",
          embedUrl: "https://www.google.com/maps/embed/v1/place?key=k&q=6.49,3.39",
          directionsUrl: "https://www.google.com/maps/dir/?api=1&destination=6.49,3.39",
        }}
      />,
    );
    expect(screen.getByTitle("Meeting point map")).toBeInTheDocument();
    expect(screen.queryByText("Blue gate at the jetty")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Get directions" })).not.toBeInTheDocument();
  });

  it("shows instructions without a map when there are no coordinates", () => {
    renderWithProviders(
      <ExperienceLocationView location={{ mode: "exact-text", label: "Lagos, Nigeria", instructions: "Call on arrival" }} />,
    );
    expect(screen.getByText("Call on arrival")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Get directions" })).not.toBeInTheDocument();
  });

  it("shows only the city without coordinates, and nothing without a location", () => {
    renderWithProviders(<ExperienceLocationView location={{ mode: "label", label: "Lagos, Nigeria" }} />);
    expect(screen.getByText("Lagos, Nigeria")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    const { container } = renderWithProviders(<ExperienceLocationView location={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the landmark and its photo above the map", () => {
    renderWithProviders(
      <ExperienceLocationView
        location={{ mode: "approximate", label: "Lagos, Nigeria", embedUrl: "https://www.google.com/maps/embed/v1/view?key=k&center=6.5,3.39" }}
        landmark={{ text: "The blue gate opposite the jetty", photoUrl: "https://img.example/gate.jpg", stops: [] }}
      />,
    );
    expect(screen.getByText("The blue gate opposite the jetty")).toBeInTheDocument();
    expect(screen.getByAltText("The meeting point")).toHaveAttribute("src", "https://img.example/gate.jpg");
  });

  it("still shows the landmark when there's no map to show", () => {
    renderWithProviders(<ExperienceLocationView location={null} landmark={{ text: "The blue gate", photoUrl: null, stops: [] }} />);
    expect(screen.getByRole("heading", { name: "Where you'll be" })).toBeInTheDocument();
    expect(screen.getByText("The blue gate")).toBeInTheDocument();
    expect(screen.queryByText(/Exact meeting point shared after booking/)).not.toBeInTheDocument();
  });

  it("lists every place, in order, when the experience goes to more than one", () => {
    renderWithProviders(
      <ExperienceLocationView
        location={null}
        landmark={{ text: "Tafawa Balewa Square", photoUrl: null, stops: ["Tafawa Balewa Square", "Cathedral Church of Christ", "Jankara Market"] }}
      />,
    );
    expect(screen.getByText("Meet at Tafawa Balewa Square")).toBeInTheDocument();
    const places = screen.getByRole("list", { name: "Places on this experience" });
    expect(Array.from(places.querySelectorAll("li")).map((li) => li.textContent)).toEqual([
      "1Tafawa Balewa Square",
      "2Cathedral Church of Christ",
      "3Jankara Market",
    ]);
  });

  it("lists no places for a single meeting point", () => {
    renderWithProviders(<ExperienceLocationView location={null} landmark={{ text: "The blue gate", photoUrl: null, stops: [] }} />);
    expect(screen.queryByRole("list", { name: "Places on this experience" })).not.toBeInTheDocument();
    expect(screen.getByText("The blue gate")).toBeInTheDocument();
  });

  it("shows nothing with neither a location nor a landmark", () => {
    const { container } = renderWithProviders(<ExperienceLocationView location={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
