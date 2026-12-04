import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useDateFormat } from "@hooks/index";
import type { SheetDate } from "@features/commissioning/pdfs/exports/ListPDFSharedComponents";
import { dateForWeekDayNumber, getDayName } from "@shared/utils";

/**
 * What the sheets printed for a station — the pickup list and the members'
 * notice — say alike: the delivery day's week, weekday and date for the
 * sheet's head.
 */
export function useStationSheetLabels(year: number, week: number) {
  const { t } = useTranslation();
  const { formatDate } = useDateFormat();

  const sheetDate = useCallback(
    (dayNumber: number): SheetDate => ({
      week,
      weekday: getDayName(dayNumber, t),
      date: formatDate(dateForWeekDayNumber(year, week, dayNumber)) ?? undefined,
    }),
    [t, formatDate, year, week],
  );

  return { sheetDate };
}
