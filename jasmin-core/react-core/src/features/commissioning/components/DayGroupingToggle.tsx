import { Button, Space } from "antd";
import { useTranslation } from "react-i18next";

interface DayGroupingToggleProps {
  /** Whether the planning grid groups each size's days together. */
  daysTogether: boolean;
  onChange: (daysTogether: boolean) => void;
}

/** The share planning's choice between a column group per day and one per
 *  size with its days side by side. */
export default function DayGroupingToggle({
  daysTogether,
  onChange,
}: DayGroupingToggleProps) {
  const { t } = useTranslation();
  return (
    <Space.Compact>
      <Button
        type={daysTogether ? "default" : "primary"}
        aria-pressed={!daysTogether}
        onClick={() => onChange(false)}
      >
        {t("commissioning.separate_days")}
      </Button>
      <Button
        type={daysTogether ? "primary" : "default"}
        aria-pressed={daysTogether}
        onClick={() => onChange(true)}
      >
        {t("commissioning.combined_view")}
      </Button>
    </Space.Compact>
  );
}
