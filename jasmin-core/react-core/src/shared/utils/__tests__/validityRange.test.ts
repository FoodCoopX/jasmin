import dayjs from "dayjs";
import { describe, expect, it } from "vitest";

import { endWithinWindow, lastDayInRange, outsideWindow } from "../validityRange";

describe("outsideWindow", () => {
  const window = { valid_from: "2026-03-02", valid_until: "2026-06-28" };

  it("tells the dates before and after a window from those within it", () => {
    expect(outsideWindow(dayjs("2026-02-23"), window)).toBe(true);
    expect(outsideWindow(dayjs("2026-03-02"), window)).toBe(false);
    expect(outsideWindow(dayjs("2026-06-28"), window)).toBe(false);
    expect(outsideWindow(dayjs("2026-07-05"), window)).toBe(true);
  });

  it("leaves the later dates open for an open window", () => {
    expect(outsideWindow(dayjs("2030-12-29"), { valid_from: "2026-03-02" })).toBe(false);
  });

  it("rules nothing out without a date or a window", () => {
    expect(outsideWindow(undefined, window)).toBe(false);
    expect(outsideWindow(dayjs("2020-01-06"), null)).toBe(false);
  });
});

describe("endWithinWindow", () => {
  it("ends with a window that ends sooner", () => {
    const end = endWithinWindow(dayjs("2027-01-03"), { valid_until: "2026-06-28" });

    expect(end?.format("YYYY-MM-DD")).toBe("2026-06-28");
  });

  it("keeps an end within the window, or of an open one", () => {
    const end = dayjs("2026-05-31");

    expect(endWithinWindow(end, { valid_until: "2026-06-28" })).toBe(end);
    expect(endWithinWindow(end, { valid_from: "2026-03-02" })).toBe(end);
    expect(endWithinWindow(null, { valid_until: "2026-06-28" })).toBeNull();
  });
});

describe("lastDayInRange", () => {
  const range = ["2026-01-01", "2026-12-31"] as const;

  it("is the range's end for a record running past it", () => {
    expect(lastDayInRange({ valid_from: "2025-01-06", valid_until: null }, ...range)).toBe(
      "2026-12-31",
    );
  });

  it("is the record's end when it ends inside the range", () => {
    expect(
      lastDayInRange({ valid_from: "2025-01-06", valid_until: "2026-06-28" }, ...range),
    ).toBe("2026-06-28");
  });

  it("is null for a record ended before the range or starting after it", () => {
    expect(
      lastDayInRange({ valid_from: "2025-01-06", valid_until: "2025-12-28" }, ...range),
    ).toBeNull();
    expect(lastDayInRange({ valid_from: "2027-01-04" }, ...range)).toBeNull();
  });
});
