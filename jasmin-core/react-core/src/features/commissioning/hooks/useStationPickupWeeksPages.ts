import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { getCommissioningPackingListStationPickupWeeksRetrieveQueryOptions } from "@shared/api/generated/commissioning/commissioning";
import type { PickupWeeksPageData } from "@features/commissioning/pdfs/exports/StationPickupWeeksPDF";
import { PICKUP_WEEKS_PER_SHEET } from "@features/commissioning/utils/pickupWeeksSheet";
import { useDateFormat } from "@hooks/index";
import { useTenantLanguageT } from "@hooks/configuration/useTenantLanguageT";
import { dateForWeekDayNumber, getDayName } from "@shared/utils";

interface Station {
  value: string;
  label: string;
}

/**
 * The pickup lists over several weeks from ``year``/``week`` on, for each of
 * the day's ``stations`` that has a member there in one of the weeks. Loads
 * only while ``enabled``; ``null`` until every station's list is in, or when
 * none has members.
 */
export function useStationPickupWeeksPages({
  year,
  week,
  dayNumber,
  stations,
  enabled,
}: {
  year: number;
  week: number;
  dayNumber: number | null;
  stations: Station[];
  enabled: boolean;
}) {
  const tenantT = useTenantLanguageT();
  const { formatDate } = useDateFormat();
  const loadedDay = enabled ? dayNumber : null;

  const queries = useQueries({
    queries:
      loadedDay !== null
        ? stations.map((station) =>
            getCommissioningPackingListStationPickupWeeksRetrieveQueryOptions({
              year,
              delivery_week: week,
              num_weeks: PICKUP_WEEKS_PER_SHEET,
              day_number: loadedDay,
              delivery_station: station.value,
            }),
          )
        : [],
  });

  const pagesByStation = useMemo(() => {
    if (
      loadedDay === null ||
      queries.length === 0 ||
      queries.some((query) => query.isLoading)
    )
      return null;
    const pages = new Map<string, PickupWeeksPageData>();
    stations.forEach((station, index) => {
      const pickupWeeks = queries[index]?.data;
      if (!pickupWeeks || pickupWeeks.rows.length === 0) return;
      const weeks = pickupWeeks.weeks.map((pickupWeek) => ({
        week: pickupWeek.delivery_week,
        date:
          formatDate(
            dateForWeekDayNumber(
              pickupWeek.year,
              pickupWeek.delivery_week,
              loadedDay,
            ),
          ) ?? "",
      }));
      pages.set(station.value, {
        stationName: station.label,
        sheetDate: {
          week: weeks[0]?.week ?? week,
          weekday: getDayName(loadedDay, tenantT),
          date: tenantT("commissioning.pickup_weeks_sheet.until_week", {
            week: weeks.at(-1)?.week ?? week,
          }),
        },
        weeks,
        columns: pickupWeeks.columns,
        rows: pickupWeeks.rows,
      });
    });
    return pages;
  }, [loadedDay, queries, stations, formatDate, week, tenantT]);

  const dayPages = useMemo(() => {
    const pages = pagesByStation ? [...pagesByStation.values()] : [];
    return pages.length > 0 ? pages : null;
  }, [pagesByStation]);

  /** The one station's list, ``null`` while loading or without members. */
  const stationPages = (stationId: string | null): PickupWeeksPageData[] | null => {
    const page = stationId ? pagesByStation?.get(stationId) : undefined;
    return page ? [page] : null;
  };

  return { dayPages, stationPages };
}
