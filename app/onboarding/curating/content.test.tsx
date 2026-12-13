import { StrictMode } from "react";
import { screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiUrl } from "@/test/msw/handlers";
import { server } from "@/test/msw/server";
import { renderWithProviders } from "@/test/utils/render";

import { CuratingContent } from "./content";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const renderPage = () =>
  renderWithProviders(
    <StrictMode>
      <CuratingContent />
    </StrictMode>,
  );

describe("CuratingContent", () => {
  afterEach(() => vi.clearAllMocks());

  it("shows the loader with no button, saves the answers, then goes home on its own after two turns of the dial (5.2s)", async () => {
    let saved: unknown;
    server.use(
      http.put(apiUrl("/profile/me"), async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ message: "ok" });
      }),
    );
    const started = Date.now();

    renderPage();

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"), { timeout: 7000 });
    expect(Date.now() - started).toBeGreaterThanOrEqual(5100);
    expect(saved).toMatchObject({ completed: true });
    expect(router.replace).toHaveBeenCalledTimes(1);
    // A quick save never needed the bar.
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  }, 10_000);

  it("shows a progress bar once the save outlasts the loader, then fills it and goes home", async () => {
    server.use(
      http.put(apiUrl("/profile/me"), async () => {
        await delay(6700);
        return HttpResponse.json({ message: "ok" });
      }),
    );

    renderPage();

    const bar = await screen.findByRole("progressbar", { name: "Loading" }, { timeout: 6000 });
    expect(router.replace).not.toHaveBeenCalled();

    await waitFor(() => expect(bar).toHaveAttribute("aria-valuenow", "100"), { timeout: 3000 });
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"), { timeout: 2000 });
  }, 15_000);

  it("goes back to the results page that sent them to the quiz, with its filters", async () => {
    window.sessionStorage.setItem("myjourny:quiz-return", "/categories/local-food-drinks?subcategory=street-food-markets");
    server.use(http.put(apiUrl("/profile/me"), () => HttpResponse.json({ message: "ok" })));

    renderPage();

    await waitFor(
      () => expect(router.replace).toHaveBeenCalledWith("/categories/local-food-drinks?subcategory=street-food-markets"),
      { timeout: 7000 },
    );
    expect(window.sessionStorage.getItem("myjourny:quiz-return")).toBeNull();
  }, 10_000);

  it("still goes home when the save fails", async () => {
    server.use(http.put(apiUrl("/profile/me"), () => HttpResponse.json({ message: "nope" }, { status: 500 })));

    renderPage();

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"), { timeout: 7000 });
  }, 10_000);
});
