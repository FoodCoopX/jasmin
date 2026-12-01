import { useTranslation } from "react-i18next";
import { PlaceholderIcon } from "@shared/icons";

const DocumentationFertilizers = () => {
  const { t } = useTranslation();
  return (
    <div>
      <PlaceholderIcon role="img" aria-label={t("common.coming_soon")} />
    </div>
  );
};

export default DocumentationFertilizers;
