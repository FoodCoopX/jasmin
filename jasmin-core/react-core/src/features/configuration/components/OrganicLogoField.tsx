import { Col, Typography } from "antd";
import { useTranslation } from "react-i18next";
import { PictureUploadField, usePictureUpload } from "@shared/ui";
import { useTenant } from "@hooks/index";
import { resolveMediaUrl } from "@features/configuration/pages/utils/tenantSettingsMapping";

const { Text } = Typography;

/**
 * The organic logo the farm's documents and labels print. Uploaded on its own
 * multipart PATCH, apart from the page's autosave.
 */
export default function OrganicLogoField() {
  const { t } = useTranslation();
  const { tenant, refreshTenant } = useTenant();
  const { uploading, uploadPicture } = usePictureUpload({
    endpoint: `/api/tenants/tenants/${tenant?.id ?? ""}/`,
    fieldName: "bio_logo",
    invalidate: refreshTenant,
    successMessage: t("tenant.files.bio_logo_saved"),
    errorMessage: t("common.error_saving_data"),
  });

  return (
    <Col xs={24} md={8}>
      <div className="settings-item">
        <Text strong>{t("tenant.files.current_bio_logo")}</Text>
        <div className="mt-8">
          <PictureUploadField
            pictureUrl={resolveMediaUrl(tenant?.bio_logo)}
            uploading={uploading}
            onUpload={uploadPicture}
            previewVariant="inline"
            showDelete={false}
          />
        </div>
      </div>
    </Col>
  );
}
