import { useEffect, useRef, useState } from "react";

/** The planning modes from the coarsest to the finest. */
const PLANNING_MODES_BY_DETAIL = ["basic", "tours", "stations"];

/** The finer of two planning modes. */
const finerPlanningMode = (a: string, b: string): string =>
  PLANNING_MODES_BY_DETAIL.indexOf(a) >= PLANNING_MODES_BY_DETAIL.indexOf(b)
    ? a
    : b;

interface UsePlanningModeParams {
  /** The farm's ``default_planning_granularity``. */
  defaultMode: string;
  /** Whether the week's amounts are the same at every station of a day, and
   *  at every station of a tour; null until the check has answered. */
  daysOk: boolean | null;
  toursOk: boolean | null;
  toursExist: boolean;
  /** False while the week's delivery days are still loading. */
  ready: boolean;
  /** The week (and share option) shown; a new one opens afresh. */
  week: string;
}

/**
 * The share planning's mode. A week opens in the farm's default mode, or in a
 * finer one where its planned amounts already differ below that level
 * (between the tours of a day, or the stations of a tour), so nothing planned
 * is hidden; a farm planning by tours plans by days where the week has none. A
 * new answer for the same week, after a save, only ever refines the mode, so a
 * mode picked in the selector stays. An effect, not a derived value: a derived
 * value would override the selector on every render.
 */
export function usePlanningMode({
  defaultMode,
  daysOk,
  toursOk,
  toursExist,
  ready,
  week,
}: UsePlanningModeParams): [string, (mode: string) => void] {
  const [planningMode, setPlanningMode] = useState<string>(defaultMode);
  const openedAs = useRef<string | null>(null);

  useEffect(() => {
    if (daysOk === null || toursOk === null || !ready) return;
    const neededMode = daysOk
      ? "basic"
      : toursOk && toursExist
        ? "tours"
        : "stations";
    // A changed farm default opens the week afresh too: after a reload the
    // tenant's settings can arrive after the week, which opened on the
    // fallback default.
    const opening = `${week}|${defaultMode}`;
    const opensWeek = openedAs.current !== opening;
    openedAs.current = opening;
    const farmDefault =
      defaultMode === "tours" && !toursExist ? "basic" : defaultMode;
    setPlanningMode((current) =>
      finerPlanningMode(opensWeek ? farmDefault : current, neededMode),
    );
  }, [daysOk, toursOk, toursExist, ready, week, defaultMode]);

  return [planningMode, setPlanningMode];
}
