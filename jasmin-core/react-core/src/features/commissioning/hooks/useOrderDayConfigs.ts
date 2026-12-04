import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import {
  useWashingCleaningVisibility,
  type WashingCleaningVisibility,
} from "@hooks/index";
import { orderDayConfigs } from "../utils/orderDays";

/** The work days the Orders page asks for, washing and cleaning only where
 * the farm shows them. */
export function useOrderDayConfigs() {
  const { t } = useTranslation();
  const shownWorkDays = useWashingCleaningVisibility();
  return useMemo(() => orderDayConfigs(t, shownWorkDays), [t, shownWorkDays]);
}

/** The variant of the work days' help text (``tooltip.order_days_<context>``)
 * naming only the days and lists the farm shows; none for all of them. */
function shownWorkDaysContext({
  showsWashing,
  showsCleaning,
}: WashingCleaningVisibility): string | undefined {
  if (showsWashing && showsCleaning) return undefined;
  if (showsWashing) return "washing";
  if (showsCleaning) return "cleaning";
  return "no_washing_cleaning";
}

/** The help text of the Orders page's work days, which names washing and
 * cleaning only where the farm shows them. */
export function useOrderDaysTooltip() {
  const { t } = useTranslation();
  const shownWorkDays = useWashingCleaningVisibility();
  return t("tooltip.order_days", {
    context: shownWorkDaysContext(shownWorkDays),
  });
}
