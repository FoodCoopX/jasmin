import { useTranslation } from "react-i18next";
import { useRoles } from "@shared/auth";
import { OpenRecordButton } from "@shared/ui";
import ResellerEditModal from "../modals/ResellerEditModal";

interface OpenResellerButtonProps {
  resellerId: string | null | undefined;
}

/** The arrow after a reseller's name that opens its edit dialog, for the office. */
export default function OpenResellerButton({
  resellerId,
}: OpenResellerButtonProps) {
  const { t } = useTranslation();
  const { isOffice } = useRoles();
  if (!isOffice || !resellerId) return null;
  return (
    <OpenRecordButton
      label={t("commissioning.edit_reseller")}
      renderDialog={(close) => (
        <ResellerEditModal resellerId={resellerId} onClose={close} />
      )}
    />
  );
}
