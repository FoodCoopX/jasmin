import { useTranslation } from "react-i18next";
import { useRoles } from "@shared/auth";
import { OpenRecordButton } from "@shared/ui";
import DeliveryStationEditModal from "../modals/DeliveryStationEditModal";

interface OpenDeliveryStationButtonProps {
  deliveryStationId: string | null | undefined;
}

/** The arrow after a delivery station's name that opens its edit dialog, for the office. */
export default function OpenDeliveryStationButton({
  deliveryStationId,
}: OpenDeliveryStationButtonProps) {
  const { t } = useTranslation();
  const { isOffice } = useRoles();
  if (!isOffice || !deliveryStationId) return null;
  return (
    <OpenRecordButton
      label={t("commissioning.edit_delivery_station")}
      renderDialog={(close) => (
        <DeliveryStationEditModal
          deliveryStationId={deliveryStationId}
          onClose={close}
        />
      )}
    />
  );
}
