import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { MultiSelect } from "./host-builder-multi-select";

const options = [
  { value: "en", label: "English" },
  { value: "yo", label: "Yoruba" },
];

function show(selected: string[] = []) {
  const onToggle = vi.fn();
  renderWithProviders(<MultiSelect label="Languages" placeholder="Pick languages" options={options} selected={selected} onToggle={onToggle} />);
  return onToggle;
}

describe("MultiSelect", () => {
  it("shows the placeholder and keeps the list closed to begin with", () => {
    show();
    expect(screen.getByRole("button", { name: "Languages" })).toHaveTextContent("Pick languages");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("opens the list, marks what is picked and reports a choice", async () => {
    const onToggle = show(["en"]);
    await userEvent.click(screen.getByRole("button", { name: "Languages" }));
    expect(screen.getByRole("option", { name: "English" })).toHaveAttribute("aria-selected", "true");
    await userEvent.click(screen.getByRole("option", { name: "Yoruba" }));
    expect(onToggle).toHaveBeenCalledWith("yo");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("takes a choice off with its X", async () => {
    const onToggle = show(["yo"]);
    await userEvent.click(screen.getByRole("button", { name: "Remove Yoruba" }));
    expect(onToggle).toHaveBeenCalledWith("yo");
  });

  it("closes on Escape and on a click outside", async () => {
    show();
    const trigger = screen.getByRole("button", { name: "Languages" });
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await userEvent.click(trigger);
    await userEvent.click(document.body);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
