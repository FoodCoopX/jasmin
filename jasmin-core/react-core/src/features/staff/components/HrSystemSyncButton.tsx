import { Button } from "antd";
import { useTranslation } from "react-i18next";
import { SyncIcon } from "@shared/icons";

interface HrSystemSyncButtonProps {
  syncing: boolean;
  onSync: () => void;
}

/** Starts a sync with the tenant's HR system. */
export default function HrSystemSyncButton({
  syncing,
  onSync,
}: HrSystemSyncButtonProps) {
  const { t } = useTranslation();
  return (
    <Button
      color="magenta"
      variant="solid"
      icon={<SyncIcon />}
      loading={syncing}
      onClick={onSync}
    >
      {t("staff.sync_from_hr_system")}
    </Button>
  );
}
