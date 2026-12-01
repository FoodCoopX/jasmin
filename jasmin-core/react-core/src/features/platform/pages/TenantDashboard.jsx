import { useTranslation } from "react-i18next";
import { PlaceholderIcon } from "@shared/icons";

// This should be a simple page showing you're logged in
const TenantDashboard = () => {
  const { t } = useTranslation();
  return (
    <div>
      <PlaceholderIcon role="img" aria-label={t("common.coming_soon")} />
    </div>
  );
};

export default TenantDashboard;
