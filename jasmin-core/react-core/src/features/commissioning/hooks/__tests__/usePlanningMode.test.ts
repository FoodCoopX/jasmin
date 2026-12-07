import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { usePlanningMode } from "../usePlanningMode";

type Params = Parameters<typeof usePlanningMode>[0];

/** A loaded week of several days whose amounts are the same at every station
 *  of a day, but not on every day. */
const uniformWeek = (overrides: Partial<Params> = {}): Params => ({
  defaultMode: "basic",
  weeksOk: false,
  daysOk: true,
  toursOk: true,
  toursExist: true,
  severalDays: true,
  ready: true,
  week: "HARVEST_SHARE-2026-10",
  ...overrides,
});

const NEXT_WEEK = "HARVEST_SHARE-2026-11";

const renderPlanningMode = (initialProps: Params) =>
  renderHook((params: Params) => usePlanningMode(params), { initialProps });

describe("usePlanningMode", () => {
  it("opens a uniform week in the farm's default", () => {
    const { result } = renderPlanningMode(
      uniformWeek({ defaultMode: "stations" }),
    );

    expect(result.current[0]).toBe("stations");
  });

  it("opens a week finer than the default where its amounts differ below it", () => {
    const byTours = renderPlanningMode(uniformWeek({ daysOk: false }));
    expect(byTours.result.current[0]).toBe("tours");

    const byStations = renderPlanningMode(
      uniformWeek({ daysOk: false, toursOk: false }),
    );
    expect(byStations.result.current[0]).toBe("stations");
  });

  it("plans by days where the farm plans by tours but the week has none", () => {
    const { result } = renderPlanningMode(
      uniformWeek({ defaultMode: "tours", toursExist: false }),
    );

    expect(result.current[0]).toBe("basic");
  });

  it("waits for the week's delivery days before it opens the week", () => {
    const { result, rerender } = renderPlanningMode(
      uniformWeek({ daysOk: false, toursOk: false, ready: false }),
    );
    expect(result.current[0]).toBe("basic");

    rerender(uniformWeek({ daysOk: false, toursOk: false }));
    expect(result.current[0]).toBe("stations");
  });

  it("opens the next week in the farm's default after the last one was refined", () => {
    const { result, rerender } = renderPlanningMode(
      uniformWeek({ daysOk: false, toursOk: false }),
    );
    expect(result.current[0]).toBe("stations");

    rerender(uniformWeek({ week: NEXT_WEEK }));
    expect(result.current[0]).toBe("basic");
  });

  it("opens the next week in the farm's default after a pick in the selector", () => {
    const { result, rerender } = renderPlanningMode(uniformWeek());
    act(() => result.current[1]("stations"));
    expect(result.current[0]).toBe("stations");

    rerender(uniformWeek({ week: NEXT_WEEK }));
    expect(result.current[0]).toBe("basic");
  });

  it("keeps a mode picked in the selector when the same week answers again", () => {
    const { result, rerender } = renderPlanningMode(uniformWeek());
    act(() => result.current[1]("stations"));

    rerender(uniformWeek({ daysOk: false }));
    expect(result.current[0]).toBe("stations");
  });

  it("refines a picked mode when a save in the same week needs a finer one", () => {
    const { result, rerender } = renderPlanningMode(uniformWeek());
    act(() => result.current[1]("tours"));

    rerender(uniformWeek({ daysOk: false, toursOk: false }));
    expect(result.current[0]).toBe("stations");
  });

  it("takes the farm's default when it arrives after the week opened", () => {
    const { result, rerender } = renderPlanningMode(uniformWeek());
    expect(result.current[0]).toBe("basic");

    rerender(uniformWeek({ defaultMode: "stations" }));
    expect(result.current[0]).toBe("stations");
  });

  describe("per week", () => {
    it("opens a week with one amount on every day per week where that is the farm's default", () => {
      const { result } = renderPlanningMode(
        uniformWeek({ defaultMode: "weeks", weeksOk: true }),
      );

      expect(result.current[0]).toBe("weeks");
    });

    it("opens a week whose days differ per day", () => {
      const { result } = renderPlanningMode(
        uniformWeek({ defaultMode: "weeks" }),
      );

      expect(result.current[0]).toBe("basic");
    });

    it("plans a week of a single delivery day per day", () => {
      const { result } = renderPlanningMode(
        uniformWeek({ defaultMode: "weeks", weeksOk: true, severalDays: false }),
      );

      expect(result.current[0]).toBe("basic");
    });

    it("keeps the farm's per-day default for a week planned the same on every day", () => {
      const { result } = renderPlanningMode(uniformWeek({ weeksOk: true }));

      expect(result.current[0]).toBe("basic");
    });
  });
});
