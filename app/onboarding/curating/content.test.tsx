import { waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/test/utils/render";

import { CuratingContent } from "./content";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

// The save succeeds straight away.
vi.mock("@/lib/queries/profile", () => ({
  useUpdateProfile: () => ({ mutate: (_body: unknown, { onSuccess }: { onSuccess: () => void }) => onSuccess() }),
}));

beforeEach(() => {
  replace.mockClear();
  window.sessionStorage.clear();
});

describe("CuratingContent", () => {
  it("goes home after the quiz when nothing sent them to it", async () => {
    renderWithProviders(<CuratingContent />);

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"), { timeout: 3000 });
  });

  it("goes back to the results page that sent them to the quiz, with its filters", async () => {
    window.sessionStorage.setItem("myjourny:quiz-return", "/categories/local-food-drinks?subcategory=street-food-markets");
    const { getByText } = renderWithProviders(<CuratingContent />);

    await waitFor(() =>
      expect(getByText("Continue").closest("a")).toHaveAttribute(
        "href",
        "/categories/local-food-drinks?subcategory=street-food-markets",
      ),
    );
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/categories/local-food-drinks?subcategory=street-food-markets"), {
      timeout: 3000,
    });
  });
});
