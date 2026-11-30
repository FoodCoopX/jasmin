import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { endWithinWindow, outsideWindow } from "../variationWindow";

describe("outsideWindow", () => {
  const window = { valid_from: "2026-03-02", valid_until: "2026-06-28" };

  it("tells the dates before and after a variation from those within it", () => {
    expect(outsideWindow(dayjs("2026-02-23"), window)).toBe(true);
    expect(outsideWindow(dayjs("2026-03-02"), window)).toBe(false);
    expect(outsideWindow(dayjs("2026-06-28"), window)).toBe(false);
    expect(outsideWindow(dayjs("2026-07-05"), window)).toBe(true);
  });

  it("leaves the later dates open for an open variation", () => {
    expect(outsideWindow(dayjs("2030-12-29"), { valid_from: "2026-03-02" })).toBe(false);
  });

  it("rules nothing out without a date or a variation", () => {
    expect(outsideWindow(undefined, window)).toBe(false);
    expect(outsideWindow(dayjs("2020-01-06"), null)).toBe(false);
  });
});

describe("endWithinWindow", () => {
  it("ends a term with a variation that ends sooner", () => {
    const end = endWithinWindow(dayjs("2027-01-03"), { valid_until: "2026-06-28" });

    expect(end?.format("YYYY-MM-DD")).toBe("2026-06-28");
  });

  it("keeps a term that ends within the variation, or of an open one", () => {
    const end = dayjs("2026-05-31");

    expect(endWithinWindow(end, { valid_until: "2026-06-28" })).toBe(end);
    expect(endWithinWindow(end, { valid_from: "2026-03-02" })).toBe(end);
    expect(endWithinWindow(null, { valid_until: "2026-06-28" })).toBeNull();
  });
});
