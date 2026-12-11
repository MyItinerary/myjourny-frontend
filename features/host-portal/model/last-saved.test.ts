import { afterEach, describe, expect, it, vi } from "vitest";

import { lastSavedListing, rememberSavedListing } from "./last-saved";

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe("last saved listing", () => {
  it("is nothing until a listing has been saved", () => {
    expect(lastSavedListing()).toBeNull();
  });

  it("remembers the listing the host just saved", () => {
    rememberSavedListing("exp-1");
    rememberSavedListing("exp-2");
    expect(lastSavedListing()).toBe("exp-2");
  });

  it("carries on without pinning anything when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => rememberSavedListing("exp-1")).not.toThrow();
    expect(lastSavedListing()).toBeNull();
  });
});
