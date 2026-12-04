import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import BaseEntitySelector, {
  type SelectorOption,
} from "@shared/selectors/BaseEntitySelector";

interface PackingStationSelectorProps {
  /** The picked packing station, ``null`` for all of them. */
  selectedPackingStation: number | null;
  setSelectedPackingStation: (value: number | null) => void;
  /** How many packing stations the farm packs at, numbered from 1. */
  count: number;
}

/** Picks one of the farm's packing stations, or all of them. */
const PackingStationSelector = ({
  selectedPackingStation,
  setSelectedPackingStation,
  count,
}: PackingStationSelectorProps) => {
  const { t } = useTranslation();

  const options = useMemo<SelectorOption<number | null>[]>(
    () => [
      { value: null, label: t("commissioning.all_packing_stations") },
      ...Array.from({ length: count }, (_, index) => ({
        value: index + 1,
        label: t("commissioning.packing_station_number", { number: index + 1 }),
      })),
    ],
    [count, t],
  );

  return (
    <BaseEntitySelector<number | null>
      value={selectedPackingStation}
      onValueChange={setSelectedPackingStation}
      options={options}
      placeholder={t("commissioning.packing_station")}
    />
  );
};

export default PackingStationSelector;
