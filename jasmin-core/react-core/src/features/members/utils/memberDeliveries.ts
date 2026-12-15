import dayjs from "dayjs";
import type { ShareDelivery } from "@shared/api/generated/models";
import { dateForWeekDayNumber } from "@shared/utils";

/** Orders ISO weeks across years: 2026-W52 < 2027-W01. */
export const yearWeekKey = (year: number, week: number) => year * 100 + week;

/** The day a delivery is handed out. */
export const deliveryDate = (
  delivery: Pick<ShareDelivery, "year" | "delivery_week" | "delivery_day_number">,
) =>
  dateForWeekDayNumber(
    delivery.year,
    delivery.delivery_week,
    delivery.delivery_day_number,
  );

/** The share the member ordered, "share type size". A virtual size is
 *  delivered as several physical shares that all carry the ordered one. */
export const orderedShareName = (
  delivery: ShareDelivery,
  sizeLabel: (size: string, sizeName?: string | null) => string,
) =>
  [
    delivery.ordered_share_type_name || delivery.share_type_name,
    delivery.ordered_variation_name
      ? sizeLabel(
          delivery.ordered_variation_name,
          delivery.ordered_variation_size_name,
        )
      : sizeLabel(
          delivery.share_type_variation_size,
          delivery.share_type_variation_size_name,
        ),
  ]
    .filter(Boolean)
    .join(" ");

/** One key per ordered share and week, so the physical deliveries of a
 *  virtual size count once. */
export const orderedShareWeekKey = (delivery: ShareDelivery) =>
  [
    delivery.year,
    delivery.delivery_week,
    delivery.ordered_share_type_name || delivery.share_type_name,
    delivery.ordered_variation_name || delivery.share_type_variation_size,
  ].join("|");

/** Whether the delivery is packed for the member: no joker taken, and
 *  confirmed where it asks for an opt-in. */
export const isPackedFor = (delivery: ShareDelivery) =>
  !delivery.joker_taken &&
  !delivery.donation_joker_taken &&
  (!delivery.requires_optin || delivery.is_opted_in);

/** The member's next delivery from ``today`` on that is packed for them. */
export function nextDelivery(
  deliveries: readonly ShareDelivery[],
  today = dayjs(),
): ShareDelivery | null {
  let next: ShareDelivery | null = null;
  for (const delivery of deliveries) {
    if (!isPackedFor(delivery)) continue;
    const date = deliveryDate(delivery);
    if (date.isBefore(today, "day")) continue;
    if (!next || date.isBefore(deliveryDate(next), "day")) next = delivery;
  }
  return next;
}
