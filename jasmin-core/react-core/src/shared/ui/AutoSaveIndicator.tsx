import { Space, Typography } from "antd";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { FailedIcon, LoadingIcon, SuccessIcon } from "@shared/icons";

const { Text } = Typography;

interface AutoSaveIndicatorProps {
  saving: boolean;
  hasChanges: boolean;
  /** The last save failed; shown until the next save starts. */
  failed?: boolean;
}

export default function AutoSaveIndicator({
  saving,
  hasChanges,
  failed = false,
}: AutoSaveIndicatorProps) {
  const { t } = useTranslation();
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    if (!saving && !hasChanges && showSaved) {
      const timer = setTimeout(() => setShowSaved(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [saving, hasChanges, showSaved]);

  useEffect(() => {
    if (saving) {
      setShowSaved(true);
    }
  }, [saving]);

  return (
    // Polite live region so the saving/saved transition is announced without
    // stealing focus; the icons are decorative (the text carries the meaning)
    // and hidden from assistive tech.
    <div role="status" aria-live="polite" className="auto-save-indicator">
      {saving ? (
        <Space size="small">
          <LoadingIcon className="app-icon--spin auto-save-indicator-saving-icon" />
          <Text type="secondary">{t("settings.saving")}</Text>
        </Space>
      ) : failed ? (
        <Space size="small">
          <FailedIcon className="text-error" />
          <Text type="danger">{t("common.error_saving")}</Text>
        </Space>
      ) : showSaved && !hasChanges ? (
        <Space size="small">
          <SuccessIcon className="text-success" />
          <Text type="secondary">{t("settings.saved")}</Text>
        </Space>
      ) : null}
    </div>
  );
}
