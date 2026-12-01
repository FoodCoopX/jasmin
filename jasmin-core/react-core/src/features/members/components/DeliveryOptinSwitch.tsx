import { Space, Switch, Typography } from "antd";
import { useTranslation } from "react-i18next";
import type { ShareDelivery } from "@shared/api/generated/models";
import { useDateFormat } from "@hooks/index";

const { Text } = Typography;

interface DeliveryOptinSwitchProps {
  delivery: ShareDelivery;
  /** The delivery's week is over: the switch only shows the decision. */
  isPast: boolean;
  onToggle: (delivery: ShareDelivery, optIn: boolean) => void;
  /** The toggle for this delivery is on its way to the server. */
  toggling: boolean;
}

/**
 * The member's yes or no to a delivery that asks for an opt-in, with its
 * deadline; once the deadline has passed, the decision it was left at.
 */
export default function DeliveryOptinSwitch({
  delivery,
  isPast,
  onToggle,
  toggling,
}: DeliveryOptinSwitchProps) {
  const { t } = useTranslation();
  const { formatDate } = useDateFormat();
  const locked = Boolean(delivery.optin_locked) || isPast;

  let label: string;
  if (locked) {
    label = delivery.is_opted_in
      ? t("members.optin_confirmed")
      : t("members.optin_skipped");
  } else if (delivery.optin_deadline) {
    label = t("members.optin_deadline_label", {
      date: formatDate(delivery.optin_deadline),
    });
  } else {
    label = t("members.optin_toggle");
  }

  return (
    <Space size={4}>
      <Switch
        size="small"
        checked={Boolean(delivery.is_opted_in)}
        disabled={locked}
        loading={toggling}
        onChange={(checked) => onToggle(delivery, checked)}
        aria-label={t("members.optin_toggle")}
      />
      <Text type="secondary" className="text-xs">
        {label}
      </Text>
    </Space>
  );
}
