import { afterEach, describe, expect, it } from "vitest";

import { isSafeReturnPath, rememberQuizReturn, takeQuizReturn } from "./quiz-return";

afterEach(() => window.sessionStorage.clear());

describe("quiz return", () => {
  it("gives back the results page saved before the quiz, once", () => {
    rememberQuizReturn("/categories/local-food-drinks?subcategory=street-food-markets");
    expect(takeQuizReturn()).toBe("/categories/local-food-drinks?subcategory=street-food-markets");
    expect(takeQuizReturn()).toBeNull();
  });

  it("is null when nothing was saved", () => {
    expect(takeQuizReturn()).toBeNull();
  });

  it("never saves or returns a link off the site", () => {
    rememberQuizReturn("https://evil.example");
    expect(takeQuizReturn()).toBeNull();
    window.sessionStorage.setItem("myjourny:quiz-return", "//evil.example");
    expect(takeQuizReturn()).toBeNull();
    expect(isSafeReturnPath("/search")).toBe(true);
    expect(isSafeReturnPath("/\\evil.example")).toBe(false);
    expect(isSafeReturnPath(null)).toBe(false);
  });
});
