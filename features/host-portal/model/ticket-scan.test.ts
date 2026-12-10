import { describe, expect, it } from "vitest";

import { ticketFromText, tidyCode } from "./ticket-scan";

describe("ticketFromText", () => {
  it("sends a scanned ticket's signed token as it is", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhYjEyIn0.c2lnbmF0dXJl";
    expect(ticketFromText(` ${token}\n`)).toEqual({ token });
  });

  it("reads a booking code however it was typed", () => {
    expect(ticketFromText("ab12cd34")).toEqual({ code: "AB12CD34" });
    expect(ticketFromText("#AB12 CD34")).toEqual({ code: "AB12CD34" });
  });

  it("isn't fooled by other QR codes or short codes", () => {
    expect(ticketFromText("https://example.com/menu")).toBeNull();
    expect(ticketFromText("AB12")).toBeNull();
    expect(ticketFromText("ZZ12CD34")).toBeNull();
  });
});

describe("tidyCode", () => {
  it("keeps letters and numbers, upper case, at most 8", () => {
    expect(tidyCode("ab-12 cd34xyz")).toBe("AB12CD34");
  });
});
