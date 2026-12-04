import { useMemo } from "react";
import { useTenant } from "@hooks/index";
import type {
  DeliveryStationDay,
  ShareDelivery,
} from "@shared/api/generated/models";
import { mondayOfIsoWeek, toApiDate } from "@shared/utils";
import { todayApiDate } from "@shared/utils/apiDate";

/**
 * What a member may change on their own upcoming deliveries: the jokers and
 * donation jokers their share type grants, and the station while the farm
 * allows station changes — each up to the delivery's `member_change_deadline`.
 * The `member_change` endpoint holds the same rules.
 */
export function useMemberDeliveryChangeRules() {
  const { getSetting } = useTenant();
  const usesJokers = Boolean(getSetting("uses_jokers", true));
  // Donation jokers are a part of the joker system.
  const usesDonationJokers =
    usesJokers && Boolean(getSetting("uses_donation_jokers", false));
  const allowsStationChange = Boolean(
    getSetting("allows_delivery_station_change", false),
  );
  const deadlineDays = Number(
    getSetting("member_changes_deadline_days_before_delivery", 3),
  );

  return useMemo(() => {
    const offersJokers = (delivery: ShareDelivery) =>
      usesJokers && (delivery.amount_of_jokers ?? 0) > 0;
    const offersDonationJokers = (delivery: ShareDelivery) =>
      usesDonationJokers && (delivery.amount_of_donation_jokers ?? 0) > 0;
    const canChange = (delivery: ShareDelivery) => {
      const deadline = delivery.member_change_deadline;
      if (!deadline || deadline < todayApiDate()) return false;
      return (
        allowsStationChange ||
        offersJokers(delivery) ||
        offersDonationJokers(delivery)
      );
    };
    // A station day a member may move the delivery to: its station still takes
    // deliveries, and the deadline of its own weekday in the delivery's week
    // is still ahead (a move to an earlier weekday can't skip that deadline).
    const mayPickStationDay = (
      stationDay: Pick<
        DeliveryStationDay,
        "delivery_station_is_active" | "delivery_day_number"
      >,
      delivery: ShareDelivery,
    ) => {
      if (stationDay.delivery_station_is_active === false) return false;
      const day = mondayOfIsoWeek(delivery.year, delivery.delivery_week).add(
        Number(stationDay.delivery_day_number ?? 0),
        "day",
      );
      const deadline = toApiDate(day.subtract(deadlineDays, "day"));
      return deadline != null && deadline >= todayApiDate();
    };
    return {
      allowsStationChange,
      offersJokers,
      offersDonationJokers,
      canChange,
      mayPickStationDay,
    };
  }, [usesJokers, usesDonationJokers, allowsStationChange, deadlineDays]);
}
