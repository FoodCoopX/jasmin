import { renderHook } from "@testing-library/react";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

// One `t` for every render, as react-i18next keeps it: the columns depend on
// it, so a new `t` per render would renew them.
const i18nMock = vi.hoisted(() => ({
  t: (key: string, fallback?: unknown) =>
    typeof fallback === "string" ? fallback : key,
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: i18nMock.t,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@shared/hooks/configuration/useTenant", () => ({
  useTenant: () => ({ getSetting: () => "DD.MM.YYYY" }),
}));

import { useTimeBoundColumns } from "../useTimeBoundColumns";

/**
 * The valid_from / valid_until columns gate the picker to Mondays / Sundays
 * via a ``disabledDate`` predicate. If that predicate depends on the
 * ``isoWeek`` plugin's ``isoWeekday()`` it crashes the picker whenever no
 * chunk has run ``dayjs.extend(isoWeek)`` yet, so it must use only *core*
 * dayjs (``day()``) and never call a plugin method.
 *
 * The key guard uses a stub that exposes ONLY ``day()`` (no ``isoWeekday``):
 * if the predicate ever uses a plugin method it throws on the stub and
 * this test goes red — regardless of what plugins the test process loaded.
 */
describe("useTimeBoundColumns disabledDate — plugin-independent weekday gating", () => {
  const getPredicates = () => {
    const { result } = renderHook(() => useTimeBoundColumns({ overlapGroup: null }));
    // The declared type is (current: Dayjs) => boolean — what AntD passes —
    // but the runtime contract this suite pins includes tolerating EMPTY
    // cells (null/undefined) without throwing. Widen locally so the
    // null-safety assertions below stay compilable.
    type NullTolerantPredicate = (current: Dayjs | null | undefined) => boolean;
    const validFrom = result.current.validFromColumn
      .disabledDate! as NullTolerantPredicate;
    const validUntil = result.current.validUntilColumn
      .disabledDate! as NullTolerantPredicate;
    return { validFrom, validUntil };
  };

  it("valid_from allows Mondays and disables other days (real dayjs)", () => {
    const { validFrom } = getPredicates();
    expect(validFrom(dayjs("2026-01-05"))).toBe(false); // Monday
    expect(validFrom(dayjs("2026-01-06"))).toBe(true); // Tuesday
    expect(validFrom(dayjs("2026-01-11"))).toBe(true); // Sunday
  });

  it("valid_until allows Sundays and disables other days (real dayjs)", () => {
    const { validUntil } = getPredicates();
    expect(validUntil(dayjs("2026-01-11"))).toBe(false); // Sunday
    expect(validUntil(dayjs("2026-01-05"))).toBe(true); // Monday
  });

  it("treats null/undefined as not-disabled (empty cell), never throwing", () => {
    const { validFrom, validUntil } = getPredicates();
    expect(validFrom(null)).toBe(false);
    expect(validFrom(undefined)).toBe(false);
    expect(validUntil(null)).toBe(false);
  });

  it("does not depend on the isoWeek plugin — works on a core-only stub", () => {
    const { validFrom, validUntil } = getPredicates();
    // This stub has NO isoWeekday(); a plugin-based impl would throw here.
    const asDay = (n: number) => ({ day: () => n }) as unknown as Dayjs;

    expect(() => validFrom(asDay(1))).not.toThrow();
    expect(validFrom(asDay(1))).toBe(false); // Monday allowed
    expect(validFrom(asDay(3))).toBe(true); // Wednesday disabled

    expect(() => validUntil(asDay(0))).not.toThrow();
    expect(validUntil(asDay(0))).toBe(false); // Sunday allowed
    expect(validUntil(asDay(4))).toBe(true); // Thursday disabled
  });
});

describe("useTimeBoundColumns validUntilFloor — per-row lower bound", () => {
  const getValidUntil = (
    floor: (record: Record<string, unknown>) => {
      minDate?: Dayjs | null;
      blockAll?: boolean;
    },
  ) => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({
        overlapGroup: null,
        validUntilFloor: floor as never,
      }),
    );
    return result.current.validUntilColumn.disabledDate! as (
      current: Dayjs,
      record?: Record<string, unknown>,
    ) => boolean;
  };

  it("disables Sundays before the row's minDate, allows minDate and later", () => {
    const minDate = dayjs("2026-09-13"); // Sunday
    const disabledDate = getValidUntil(() => ({ minDate }));
    const record = {};
    expect(disabledDate(dayjs("2026-09-06"), record)).toBe(true); // earlier Sunday
    expect(disabledDate(dayjs("2026-09-13"), record)).toBe(false); // the floor
    expect(disabledDate(dayjs("2026-09-20"), record)).toBe(false); // later Sunday
    expect(disabledDate(dayjs("2026-09-14"), record)).toBe(true); // Monday (not Sunday)
  });

  it("blockAll disables every date (open-ended child)", () => {
    const disabledDate = getValidUntil(() => ({ blockAll: true }));
    const record = {};
    expect(disabledDate(dayjs("2026-09-13"), record)).toBe(true); // even a Sunday
    expect(disabledDate(dayjs("2099-12-27"), record)).toBe(true); // far-future Sunday
  });

  it("no floor (null minDate) → only the Sunday rule applies", () => {
    const disabledDate = getValidUntil(() => ({ minDate: null }));
    const record = {};
    expect(disabledDate(dayjs("2026-09-13"), record)).toBe(false); // any Sunday ok
    expect(disabledDate(dayjs("2026-09-14"), record)).toBe(true); // Monday
  });
});

describe("useTimeBoundColumns — cross-field valid_until > valid_from", () => {
  it("disables Sundays on or before the live valid_from, allows later ones", () => {
    const { result } = renderHook(() => useTimeBoundColumns({ overlapGroup: null }));
    const validUntil = result.current.validUntilColumn.disabledDate! as (
      current: Dayjs,
      record?: Record<string, unknown>,
    ) => boolean;
    const record = { valid_from: "2026-06-22" }; // Monday, ISO 2026-W26
    expect(validUntil(dayjs("2026-06-21"), record)).toBe(true); // Sunday before start
    expect(validUntil(dayjs("2026-06-28"), record)).toBe(false); // first Sunday after (+6d)
    expect(validUntil(dayjs("2026-07-05"), record)).toBe(false); // a later Sunday
    expect(validUntil(dayjs("2026-06-22"), record)).toBe(true); // Monday (not a Sunday)
  });

  it("no valid_from selected yet → only the Sunday rule applies", () => {
    const { result } = renderHook(() => useTimeBoundColumns({ overlapGroup: null }));
    const validUntil = result.current.validUntilColumn.disabledDate! as (
      current: Dayjs,
      record?: Record<string, unknown>,
    ) => boolean;
    expect(validUntil(dayjs("2020-01-05"), {})).toBe(false); // Sunday, no floor
  });
});

describe("useTimeBoundColumns — validFromFutureOnly", () => {
  it("disables past Mondays and allows the first upcoming Monday and later", () => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({ overlapGroup: null, validFromFutureOnly: true }),
    );
    const validFrom = result.current.validFromColumn.disabledDate! as (
      current: Dayjs,
    ) => boolean;
    // Recompute the hook's floor the same way (relative to "now").
    const today = dayjs().startOf("day");
    let earliest = today.day(1);
    if (earliest.isBefore(today, "day")) earliest = earliest.add(7, "day");

    expect(validFrom(earliest)).toBe(false); // first upcoming Monday allowed
    expect(validFrom(earliest.add(7, "day"))).toBe(false); // a later Monday allowed
    expect(validFrom(earliest.subtract(7, "day"))).toBe(true); // a past Monday blocked
    expect(validFrom(earliest.add(1, "day"))).toBe(true); // Tuesday blocked (not a Monday)
  });

  it("without the flag, past Mondays are still allowed (default)", () => {
    const { result } = renderHook(() => useTimeBoundColumns({ overlapGroup: null }));
    const validFrom = result.current.validFromColumn.disabledDate! as (
      current: Dayjs,
    ) => boolean;
    expect(validFrom(dayjs("2020-01-06"))).toBe(false); // a past Monday still allowed
  });
});

describe("useTimeBoundColumns — withinPeriod", () => {
  type Predicate = (current: Dayjs, record?: Record<string, unknown>) => boolean;
  const pickers = (withinPeriod: { valid_from: string; valid_until: string | null }) => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({ overlapGroup: null, withinPeriod }),
    );
    return {
      validFrom: result.current.validFromColumn.disabledDate! as Predicate,
      validUntil: result.current.validUntilColumn.disabledDate! as Predicate,
    };
  };
  const closed = { valid_from: "2026-03-02", valid_until: "2026-06-28" };

  it("offers the starts from the period's start to its end", () => {
    const { validFrom } = pickers(closed);

    expect(validFrom(dayjs("2026-02-23"))).toBe(true); // before the period
    expect(validFrom(dayjs("2026-03-02"))).toBe(false);
    expect(validFrom(dayjs("2026-06-22"))).toBe(false);
    expect(validFrom(dayjs("2026-06-29"))).toBe(true); // after the period
  });

  it("offers no end after the period's end", () => {
    const { validUntil } = pickers(closed);

    expect(validUntil(dayjs("2026-06-28"), {})).toBe(false);
    expect(validUntil(dayjs("2026-07-05"), {})).toBe(true);
  });

  it("leaves the later dates open for an open period", () => {
    const { validFrom, validUntil } = pickers({ ...closed, valid_until: null });

    expect(validFrom(dayjs("2030-12-30"))).toBe(false);
    expect(validUntil(dayjs("2030-12-29"), {})).toBe(false);
  });
});

describe("useTimeBoundColumns — validFromEarlierMove", () => {
  // A saved row's start may move back to the floor in onboarding mode. All
  // dates are past Mondays, so the future-only floor blocks them otherwise.
  const savedStart = dayjs("2026-03-02");
  const floor = dayjs("2026-01-05");
  const saved = { key: "row-1", id: "row-1", can_be_deleted: false };
  const newRow = { key: -1 };

  type Predicate = (current: Dayjs, record?: Record<string, unknown>) => boolean;
  type Disabled = (record: Record<string, unknown>) => boolean;

  const columns = (laterAllowed: boolean, lockedOnSave = false) => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({
        overlapGroup: null,
        validFromFutureOnly: true,
        validFromLockedOnSave: lockedOnSave,
        validFromEarlierMove: (record) =>
          record.key === -1 ? null : { savedStart, floor, laterAllowed },
      }),
    );
    return {
      validFrom: result.current.validFromColumn.disabledDate! as Predicate,
      disabled: result.current.validFromColumn.disabled as Disabled,
    };
  };

  it("offers the Mondays from the floor up to the saved start", () => {
    const { validFrom } = columns(false);

    expect(validFrom(floor, saved)).toBe(false);
    expect(validFrom(dayjs("2026-02-02"), saved)).toBe(false);
    expect(validFrom(savedStart, saved)).toBe(false);
    expect(validFrom(dayjs("2025-12-29"), saved)).toBe(true); // before the floor
    expect(validFrom(dayjs("2026-02-03"), saved)).toBe(true); // not a Monday
  });

  it("blocks later Mondays unless the row may also move later", () => {
    const today = dayjs().startOf("day");
    const upcoming = today.day(1).isBefore(today, "day")
      ? today.day(1).add(7, "day")
      : today.day(1);

    expect(columns(false).validFrom(upcoming, saved)).toBe(true);
    expect(columns(true).validFrom(upcoming, saved)).toBe(false);
    // A later past Monday stays blocked by the future-only rule.
    expect(columns(true).validFrom(dayjs("2026-03-09"), saved)).toBe(true);
  });

  it("keeps a new row future-only", () => {
    const { validFrom } = columns(true);

    expect(validFrom(savedStart, newRow)).toBe(true);
  });

  it("keeps a row's start editable while it has a window", () => {
    expect(columns(false).disabled(saved)).toBe(false);
    expect(columns(false, true).disabled(saved)).toBe(false);
    expect(columns(false, true).disabled(newRow)).toBe(false);
  });

  it("locks a start without a window as before", () => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({
        overlapGroup: null,
        validFromLockedOnSave: true,
        validFromEarlierMove: () => null,
      }),
    );
    const disabled = result.current.validFromColumn.disabled as Disabled;

    expect(disabled({ key: "row-1", can_be_deleted: true })).toBe(true);
    expect(disabled(newRow)).toBe(false);
  });
});


describe("useTimeBoundColumns — overlapGroup", () => {
  it("puts the overlap group on the valid_from column for the table to check", () => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({ overlapGroup: ["share_type", "size"] }),
    );

    expect(result.current.validFromColumn.overlapGroup).toEqual([
      "share_type",
      "size",
    ]);
    expect(result.current.validUntilColumn.overlapGroup).toBeUndefined();
  });

  it("keeps the column for a group passed as a new array each render", () => {
    // A new column object makes the table re-read its rows.
    const { result, rerender } = renderHook(() =>
      useTimeBoundColumns({ overlapGroup: ["crate"] }),
    );
    const first = result.current.validFromColumn;

    rerender();

    expect(result.current.validFromColumn).toBe(first);
  });

  it("names no group for rows that may overlap", () => {
    const { result } = renderHook(() =>
      useTimeBoundColumns({ overlapGroup: null }),
    );

    expect(result.current.validFromColumn.overlapGroup).toBeNull();
  });
});
