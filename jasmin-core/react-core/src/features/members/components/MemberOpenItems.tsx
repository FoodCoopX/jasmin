import dayjs from "dayjs";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { ShareDelivery, Subscription } from "@shared/api/generated/models";
import { useDateFormat, useShareTypeVariationSizeOptions } from "@hooks/index";
import {
  deliveryDate,
  orderedShareName,
  orderedShareWeekKey,
} from "../utils/memberDeliveries";
import { bucketSubscriptions } from "../utils/memberSubscriptions";

interface MemberOpenItemsProps {
  subscriptions: Subscription[];
  /** The member's deliveries of confirmed subscriptions. */
  deliveries: ShareDelivery[];
}

/**
 * What is still open for the member: subscriptions the office hasn't
 * confirmed yet, and deliveries waiting for the member's opt-in. Information
 * only; the opt-in switch sits with the delivery. Renders nothing when
 * nothing is open.
 */
export default function MemberOpenItems({
  subscriptions,
  deliveries,
}: MemberOpenItemsProps) {
  const { t } = useTranslation();
  const { formatDate } = useDateFormat();
  const { getShareTypeVariationSizeLabel } = useShareTypeVariationSizeOptions();

  const items = useMemo(() => {
    const lines: { key: string; text: string }[] = [];

    for (const subscription of bucketSubscriptions(subscriptions).pending) {
      const values = {
        name: [
          subscription.share_type_name,
          getShareTypeVariationSizeLabel(
            subscription.share_type_variation_size ?? "",
            subscription.share_type_variation_size_name,
          ),
        ]
          .filter(Boolean)
          .join(" "),
        date: formatDate(subscription.valid_from),
      };
      lines.push({
        key: `subscription-${subscription.id}`,
        text: subscription.on_waiting_list
          ? t("members.open_items.waiting_list", values)
          : t("members.open_items.awaiting_confirmation", values),
      });
    }

    const today = dayjs();
    const seen = new Set<string>();
    const openOptins = deliveries
      .filter(
        (delivery) =>
          delivery.requires_optin &&
          !delivery.optin_locked &&
          !delivery.optin_decided_at &&
          delivery.optin_deadline &&
          !deliveryDate(delivery).isBefore(today, "day"),
      )
      .sort((a, b) => deliveryDate(a).diff(deliveryDate(b)));
    for (const delivery of openOptins) {
      const key = orderedShareWeekKey(delivery);
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push({
        key: `optin-${delivery.id}`,
        text: t("members.open_items.optin", {
          name: orderedShareName(delivery, getShareTypeVariationSizeLabel),
          week: delivery.delivery_week,
          date: formatDate(delivery.optin_deadline),
        }),
      });
    }
    return lines;
  }, [subscriptions, deliveries, t, formatDate, getShareTypeVariationSizeLabel]);

  if (items.length === 0) return null;

  return (
    <section
      className="member-open-items"
      aria-label={t("members.open_items.label")}
    >
      <div className="member-open-items__title">
        {t("members.open_items.title", { count: items.length })}
      </div>
      <ul className="member-open-items__list">
        {items.map((item) => (
          <li key={item.key} className="member-open-items__item">
            {item.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
