import { useTranslation } from "react-i18next";
import { useRoles } from "@shared/auth";
import { OpenRecordButton } from "@shared/ui";
import ShareArticleEditModal from "../modals/ShareArticleEditModal";

interface OpenShareArticleButtonProps {
  shareArticleId: string | null | undefined;
}

/** The arrow after an article's name that opens its edit dialog, for the office. */
export default function OpenShareArticleButton({
  shareArticleId,
}: OpenShareArticleButtonProps) {
  const { t } = useTranslation();
  const { isOffice } = useRoles();
  if (!isOffice || !shareArticleId) return null;
  return (
    <OpenRecordButton
      label={t("commissioning.edit_share_article")}
      renderDialog={(close) => (
        <ShareArticleEditModal shareArticleId={shareArticleId} onClose={close} />
      )}
    />
  );
}
