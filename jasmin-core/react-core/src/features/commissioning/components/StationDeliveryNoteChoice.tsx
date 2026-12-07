import { Checkbox } from "antd";
import { useTranslation } from "react-i18next";

import { useRoles } from "@shared/auth";
import { ToolTipIcon } from "@shared/ui";
import { useTenant, useTenantSettingToggle } from "@hooks/index";

/**
 * The farm's choice, saved as its setting for everyone, whether each
 * station's pickup list is printed with a delivery note in front of it. Only
 * the office changes it; the field team sees it. Not offered while the page
 * prints its sheets over several weeks, which come without notes, nor on a
 * farm that packs everything loose, whose stations get no boxes to sign for.
 */
export default function StationDeliveryNoteChoice({
  printsSeveralWeeks,
}: {
  printsSeveralWeeks: boolean;
}) {
  const { t } = useTranslation();
  const { isOffice } = useRoles();
  const { getSetting } = useTenant();
  const { value, onChange, saving } = useTenantSettingToggle(
    "pickup_lists_include_delivery_note",
    true,
  );

  if (printsSeveralWeeks || getSetting("packing_mode", "BOXES") === "BULK") return null;

  return (
    <div>
      <Checkbox
        checked={value}
        disabled={!isOffice || saving}
        onChange={(event) => onChange(event.target.checked)}
      >
        {t("commissioning.station_delivery_note.toggle")}
      </Checkbox>
      <ToolTipIcon title={t("tooltip.pickup_list_delivery_note")} />
    </div>
  );
}
