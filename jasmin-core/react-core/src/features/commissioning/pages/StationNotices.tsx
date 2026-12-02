import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DownloadScopeSection,
  StationContentsDownloads,
} from "@features/commissioning/components";
import {
  useDeliveryStationOfDay,
  useDeliveryStations,
  useShareDeliveryDays,
  useWeekStationSlots,
} from "@features/commissioning/hooks";
import { DeliveryStationSelector } from "@features/commissioning/selectors";
import { useCapability, useYearWeekState } from "@hooks/index";
import { DaySelector, WeekSelector } from "@shared/selectors";
import { ExplainerText, PageHeader, PastWarningMessage } from "@shared/ui";
import { activeAtDateForWeek } from "@shared/utils";

/**
 * The members' notices: what the shares collected at a delivery station hold,
 * for a station, a delivery day or the week.
 */
export default function StationNotices() {
  const { t } = useTranslation();
  const { selectedYear, setSelectedYear, selectedWeek, setSelectedWeek } =
    useYearWeekState();
  const [selectedDeliveryDay, setSelectedDeliveryDay] = useState<number | null>(
    null,
  );
  const offersDeliveryStations = useCapability("delivery_stations");

  const shareDeliveryDaysFilters = useMemo(
    () => ({
      active_at_date: activeAtDateForWeek(selectedYear, selectedWeek),
    }),
    [selectedYear, selectedWeek],
  );
  const { shareDeliveryDays, dayNumbers } = useShareDeliveryDays(
    shareDeliveryDaysFilters,
  );

  // Keep the selection on one of the week's delivery days.
  useEffect(() => {
    if (
      dayNumbers.length > 0 &&
      !dayNumbers.some((day) => day === selectedDeliveryDay)
    ) {
      setSelectedDeliveryDay(dayNumbers[0]);
    }
  }, [dayNumbers, selectedDeliveryDay]);

  const selectedDeliveryDayId = useMemo(() => {
    if (selectedDeliveryDay === null) return null;
    return (
      shareDeliveryDays.find((day) => day.day_number === selectedDeliveryDay)
        ?.id ?? null
    );
  }, [selectedDeliveryDay, shareDeliveryDays]);

  // The stations the day served in the selected week.
  const weekDate = activeAtDateForWeek(selectedYear, selectedWeek);
  const [selectedDeliveryStation, setSelectedDeliveryStation] =
    useDeliveryStationOfDay(selectedDeliveryDayId, { activeAtDate: weekDate });
  const { deliveryStations, noStationsListed } = useDeliveryStations(
    selectedDeliveryDayId
      ? { delivery_day: selectedDeliveryDayId, active_at_date: weekDate }
      : {},
  );
  const weekSlots = useWeekStationSlots(dayNumbers, shareDeliveryDays, weekDate);
  const downloadsProps = {
    year: selectedYear,
    week: selectedWeek,
    dayNumber: selectedDeliveryDay,
    station: deliveryStations.find(
      (station) => station.value === selectedDeliveryStation,
    ),
    dayStations: deliveryStations,
    weekSlots,
    showWeek: dayNumbers.length > 1,
  };

  return (
    <div>
      <PageHeader
        title={t("commissioning.station_contents.page_title")}
        subtitle={t("commissioning.station_contents.page_subtitle")}
      />
      <div>
        <WeekSelector
          selectedYear={selectedYear}
          setSelectedYear={setSelectedYear}
          selectedWeek={selectedWeek}
          setSelectedWeek={setSelectedWeek}
        />
        <DaySelector
          selectedDay={selectedDeliveryDay}
          setSelectedDay={setSelectedDeliveryDay}
          selectedWeek={selectedWeek}
          selectedYear={selectedYear}
          days={dayNumbers}
          suffix={t("commissioning.delivery_day")}
        />
      </div>
      <DownloadScopeSection
        title={t("commissioning.download_scopes.all_stations")}
      >
        <StationContentsDownloads {...downloadsProps} scopes={["day", "week"]} />
      </DownloadScopeSection>
      <DownloadScopeSection
        title={t("commissioning.download_scopes.one_station")}
      >
        {noStationsListed ? (
          <PastWarningMessage>
            {t("commissioning.no_station_days")}
          </PastWarningMessage>
        ) : (
          <div className="download-scope__station-row">
            <DeliveryStationSelector
              selectedDeliveryStation={selectedDeliveryStation}
              setSelectedDeliveryStation={setSelectedDeliveryStation}
              delivery_day={selectedDeliveryDayId}
              active_at_date={weekDate}
              preserveSelection
            />
            <StationContentsDownloads
              {...downloadsProps}
              scopes={["station"]}
            />
          </div>
        )}
      </DownloadScopeSection>
      {/* A host that keeps the delivery stations also keeps their box counts
          and pickup lists; the notices are all this app prints for them. */}
      {!offersDeliveryStations && (
        <ExplainerText title={t("common.info")}>
          {t("explainers.station_lists_in_tapir")}
        </ExplainerText>
      )}
    </div>
  );
}
