import { useCallback } from "react";
import { useDateFormat } from "@hooks/index";
import { useTenantLanguageT } from "@hooks/configuration/useTenantLanguageT";
import type { SheetDate } from "@features/commissioning/pdfs/exports/ListPDFSharedComponents";
import { dateForWeekDayNumber, getDayName } from "@shared/utils";

/**
 * What the sheets printed for a station — the pickup list and the members'
 * notice — say alike: the delivery day's week, weekday and date for the
 * sheet's head, in the farm's language.
 */
export function useStationSheetLabels(year: number, week: number) {
  const tenantT = useTenantLanguageT();
  const { formatDate } = useDateFormat();

  const sheetDate = useCallback(
    (dayNumber: number): SheetDate => ({
      week,
      weekday: getDayName(dayNumber, tenantT),
      date: formatDate(dateForWeekDayNumber(year, week, dayNumber)) ?? undefined,
    }),
    [tenantT, formatDate, year, week],
  );

  return { sheetDate };
}
