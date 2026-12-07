import { Card, Input, Typography } from "antd";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTenantsTenantsPartialUpdate } from "@shared/api/generated/tenants/tenants";
import { useTenant } from "@hooks/index";
import { notify } from "@shared/utils";
import { getErrorMessage } from "@shared/utils/apiError";

const { Text } = Typography;

/** The tenant's text columns a settings page shows on a card of their own. */
export type TenantTextField = "uid" | "email_for_orders";

interface TenantFieldCardProps {
  field: TenantTextField;
  label: string;
  description: string;
}

/**
 * One of the farm's own details printed on its documents. It is a column of
 * the tenant, not one of the settings the page saves, so it saves itself once
 * it is left, and only when it changed.
 */
export default function TenantFieldCard({
  field,
  label,
  description,
}: TenantFieldCardProps) {
  const { t } = useTranslation();
  const { tenant, refreshTenant } = useTenant();
  const stored = tenant?.[field] ?? "";
  const [draft, setDraft] = useState(stored);
  // The value last sent, so Enter and then leaving the field save it once.
  const committed = useRef(stored);
  useEffect(() => {
    const sent = committed.current;
    // Text typed again while the save was on its way stays.
    setDraft((current) => (current.trim() === sent ? stored : current));
    committed.current = stored;
  }, [stored]);

  const { mutate: patchTenant } = useTenantsTenantsPartialUpdate({
    mutation: {
      meta: { silent: true },
      onSuccess: () => {
        notify.success(t("common.saved_successfully"));
        void refreshTenant();
      },
      onError: (error) => {
        committed.current = stored;
        notify.error(getErrorMessage(error, t("common.error_saving_data")));
      },
    },
  });

  const commit = () => {
    const value = draft.trim();
    if (tenant?.id && value !== committed.current) {
      committed.current = value;
      patchTenant({
        id: String(tenant.id),
        data: field === "uid" ? { uid: value } : { email_for_orders: value },
      });
    }
  };

  return (
    <Card
      title={label}
      className="settings-card-header page-narrow"
      styles={{ body: { padding: "16px" } }}
    >
      <div className="settings-item">
        <Input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onPressEnter={commit}
          maxLength={field === "uid" ? 20 : undefined}
          aria-label={label}
        />
        <Text type="secondary" className="text-12">
          {description}
        </Text>
      </div>
    </Card>
  );
}
