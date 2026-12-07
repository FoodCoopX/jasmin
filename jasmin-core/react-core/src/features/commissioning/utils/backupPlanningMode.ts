import {
  dayVariationKey,
  finerPlanningMode,
  WEEK_PLANNING_MODE,
} from "../hooks/columns/columnKeys";

const BACKUP_PREFIX = "backup_";

/** What a delivery day says about its stations and their tours. */
interface DayStations {
  id?: string | number;
  delivery_stations?: readonly {
    id: string | number;
    tour_number?: number | null;
  }[] | null;
}

/**
 * The mode a row's backup is edited in: the planning page's, or a finer one
 * where the row's backup amounts already differ below it (between the days of
 * the week, the tours of a day, or the stations of a tour), so saving can't
 * flatten them. A station the row holds no backup amount for counts for
 * nothing.
 */
export function backupPlanningMode(
  pageMode: string,
  row: Record<string, unknown>,
  deliveryDays: readonly DayStations[],
  variations: readonly { id?: string | number }[],
): string {
  let daysOk = true;
  let toursOk = true;
  const dayAmountsByVariation = new Map<string, Set<number>>();
  for (const deliveryDay of deliveryDays) {
    for (const { id: variationId } of variations) {
      if (variationId === undefined) continue;
      const dayId = deliveryDay.id!;
      const amountsByTour = new Map<string, Set<number>>();
      const amounts = new Set<number>();
      for (const station of deliveryDay.delivery_stations ?? []) {
        const key = dayVariationKey({
          dayId,
          variationId,
          station: station.id,
          prefix: BACKUP_PREFIX,
        });
        if (!(key in row)) continue;
        const amount = Number(row[key]) || 0;
        amounts.add(amount);
        const tour = String(station.tour_number);
        amountsByTour.set(tour, (amountsByTour.get(tour) ?? new Set()).add(amount));
      }
      if (amounts.size > 1) daysOk = false;
      if ([...amountsByTour.values()].some((tourAmounts) => tourAmounts.size > 1)) {
        toursOk = false;
      }
      const dayAmount =
        Number(row[dayVariationKey({ dayId, variationId, prefix: BACKUP_PREFIX })]) || 0;
      const variationKey = String(variationId);
      dayAmountsByVariation.set(
        variationKey,
        (dayAmountsByVariation.get(variationKey) ?? new Set()).add(dayAmount),
      );
    }
  }
  const weeksOk =
    daysOk &&
    deliveryDays.length > 1 &&
    [...dayAmountsByVariation.values()].every((dayAmounts) => dayAmounts.size <= 1);
  const neededMode = weeksOk
    ? WEEK_PLANNING_MODE
    : daysOk
      ? "basic"
      : toursOk
        ? "tours"
        : "stations";
  return finerPlanningMode(pageMode, neededMode);
}
