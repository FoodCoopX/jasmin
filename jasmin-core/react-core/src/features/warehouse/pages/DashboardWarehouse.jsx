import { useTranslation } from "react-i18next";
import { PlaceholderIcon } from "@shared/icons";
import { ExplainerText } from "@shared/ui";

const DashboardWarehouse = () => {
  const { t } = useTranslation();
  return (
    <div>
      <PlaceholderIcon />
      <ExplainerText title={t("common.info")}>
        {t("explainers.dashboard_warehouse")}
      </ExplainerText>
    </div>
  );
};

export default DashboardWarehouse;
