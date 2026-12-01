import { PlusOutlined } from "@ant-design/icons";
import { Button, Card, Space, Tag, Typography } from "antd";
import type { KeyboardEvent } from "react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Subscription } from "@shared/api/generated/models";
import { EmptyHint, ToolTipIcon } from "@shared/ui";
import { useDateFormat } from "@hooks/index";
import PastSubscriptionsModal from "../modals/PastSubscriptionsModal";
import SubscriptionDetailModal from "../modals/SubscriptionDetailModal";
import { bucketSubscriptions } from "../utils/memberSubscriptions";
import { useShareTypeVariationSizeOptions } from "@hooks/useShareTypeVariationSizeOptions";
import "./ActiveSubscriptionsCard.css";

const { Text } = Typography;

type SubscriptionStanding = "active" | "coming" | "pending";

interface ActiveSubscriptionsCardProps {
  subscriptions: Subscription[];
  /** When set, a "+ new subscription" button is shown in the header. */
  onNewSubscription?: () => void;
  /** Hide the new-subscription button (e.g. a cancelled member). */
  canAdd?: boolean;
}

const ActiveSubscriptionsCard = ({
  subscriptions,
  onNewSubscription,
  canAdd = true,
}: ActiveSubscriptionsCardProps) => {
  const { t } = useTranslation();
  const { formatDate } = useDateFormat();
  const { getShareTypeVariationSizeLabel } = useShareTypeVariationSizeOptions();
  const [pastOpen, setPastOpen] = useState(false);
  const [selected, setSelected] = useState<Subscription | null>(null);

  const { rows, past } = useMemo(() => {
    const buckets = bucketSubscriptions(subscriptions);
    const standing = (kind: SubscriptionStanding) => (sub: Subscription) => ({
      sub,
      kind,
    });
    return {
      rows: [
        ...buckets.active.map(standing("active")),
        ...buckets.coming.map(standing("coming")),
        ...buckets.pending.map(standing("pending")),
      ],
      past: buckets.past,
    };
  }, [subscriptions]);

  const statusTag = (sub: Subscription, kind: SubscriptionStanding) => {
    if (kind === "active") {
      return (
        <Tag color="success">{t("members.subscription_status.active")}</Tag>
      );
    }
    if (kind === "coming") {
      return (
        <Tag color="processing">
          {t("members.subscription_status.starts", {
            date: formatDate(sub.valid_from),
          })}
        </Tag>
      );
    }
    if (sub.on_waiting_list) {
      return (
        <Space size={2}>
          <Tag color="orange">{t("members.on_waiting_list")}</Tag>
          <ToolTipIcon title={t("members.waiting_list_tooltip")} />
        </Space>
      );
    }
    return (
      <Tag color="warning">
        {t("members.subscription_status.awaiting_confirmation")}
      </Tag>
    );
  };

  const openOnKey = (event: KeyboardEvent, sub: Subscription) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelected(sub);
    }
  };

  const renderRow = (sub: Subscription, kind: SubscriptionStanding) => {
    const jokers = sub.amount_of_jokers ?? 0;
    const donationJokers = sub.amount_of_donation_jokers ?? 0;
    return (
      <div
        key={sub.id}
        role="button"
        tabIndex={0}
        onClick={() => setSelected(sub)}
        onKeyDown={(event) => openOnKey(event, sub)}
        className="subscription-row"
      >
        <span className="subscription-row__status">{statusTag(sub, kind)}</span>
        <span className="subscription-row__share">
          <Text strong>
            {sub.share_type_name}{" "}
            {getShareTypeVariationSizeLabel(sub.share_type_variation_size ?? "")}
          </Text>
          {sub.quantity > 1 && (
            <Text type="secondary"> · {sub.quantity}×</Text>
          )}
        </span>
        <span className="subscription-row__term">
          {sub.valid_until
            ? `${formatDate(sub.valid_from)} – ${formatDate(sub.valid_until)}`
            : t("members.from_date", { date: formatDate(sub.valid_from) })}
        </span>
        {jokers > 0 && (
          <span className="subscription-row__jokers">
            {t("members.jokers_taken", {
              taken: sub.jokers_taken ?? 0,
              total: jokers,
            })}
          </span>
        )}
        {donationJokers > 0 && (
          <span className="subscription-row__jokers">
            {t("members.donation_jokers_taken", {
              taken: sub.donation_jokers_taken ?? 0,
              total: donationJokers,
            })}
          </span>
        )}
      </div>
    );
  };

  const showNew = canAdd && onNewSubscription;

  return (
    <Card
      title={t("members.my_subscriptions")}
      className="section-card active-subscriptions-card"
      extra={
        past.length > 0 || showNew ? (
          <Space size={8} wrap>
            {past.length > 0 && (
              <Button size="small" type="link" onClick={() => setPastOpen(true)}>
                {t("members.show_past_subscriptions", { count: past.length })}
              </Button>
            )}
            {showNew && (
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                onClick={onNewSubscription}
              >
                {t("members.create_subscription")}
              </Button>
            )}
          </Space>
        ) : undefined
      }
    >
      {rows.map(({ sub, kind }) => renderRow(sub, kind))}

      {rows.length === 0 && past.length === 0 && (
        <EmptyHint>{t("members.no_active_subscriptions")}</EmptyHint>
      )}

      <PastSubscriptionsModal
        open={pastOpen}
        subscriptions={past}
        onClose={() => setPastOpen(false)}
      />

      <SubscriptionDetailModal
        subscription={selected}
        onClose={() => setSelected(null)}
      />
    </Card>
  );
};

export default ActiveSubscriptionsCard;
