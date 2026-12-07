/**
 * The station the station-day dialog tests open: the farm's delivery days and
 * the station's days on them, as the server holds them.
 */
import type {
  DeliveryStation,
  DeliveryStationDay,
  SharesDeliveryDay,
} from "@shared/api/generated/models";
import {
  makeDeliveryStation,
  makeSharesDeliveryDay,
} from "@/test/modelFixtures";

export const NOW = new Date(2026, 9, 6, 12, 0);

export type Station = DeliveryStation;

export const STATION: Station = makeDeliveryStation({
  id: "station-mill",
  short_name: "Mill",
  company_name: "Old Mill",
});

export const deliveryDay = (
  id: string,
  day_number: SharesDeliveryDay["day_number"],
  valid_from: string,
): SharesDeliveryDay => makeSharesDeliveryDay({ id, day_number, valid_from, valid_until: null });

// The farm delivers on Tuesdays and Thursdays and adds Saturdays in November.
export const DELIVERY_DAYS = [
  deliveryDay("sdd-tue", 1, "2025-01-06"),
  deliveryDay("sdd-thu", 3, "2026-01-12"),
  deliveryDay("sdd-sat", 5, "2026-11-02"),
];

export function stationDay(
  overrides: Partial<DeliveryStationDay> & { id: string },
): DeliveryStationDay {
  const deliveryDayId = overrides.delivery_day ?? "sdd-tue";
  return {
    delivery_station: STATION.id,
    delivery_station_short_name: STATION.short_name ?? "",
    delivery_station_is_active: true,
    delivery_station_name: STATION.company_name ?? null,
    coords_lat: null,
    coords_lon: null,
    tour_assignment_missing: false,
    delivery_day: deliveryDayId,
    delivery_day_number: String(DELIVERY_DAYS.find((day) => day.id === deliveryDayId)?.day_number),
    valid_from: "2025-12-29",
    valid_until: null,
    capacity: 20,
    capacity_by_week: {},
    pickup_time_begin: "14:00:00",
    pickup_time_end: "18:30:00",
    additional_pickup_days: 0,
    special_instructions: "",
    can_be_deleted: true,
    ...overrides,
  };
}

// The station's Tuesday as it ran last year, closed.
export const TUESDAY_2025 = stationDay({
  id: "sd-tue-2025",
  valid_from: "2025-01-06",
  valid_until: "2025-12-28",
  capacity: 18,
  pickup_time_begin: "15:00:00",
  pickup_time_end: "18:00:00",
  can_be_deleted: false,
});
// The station's current Tuesday, booked into December; week 40 is already over.
export const TUESDAY = stationDay({
  id: "sd-tue",
  capacity: 20,
  capacity_by_week: {
    "2026-40": { occupied: 19, free: 1 },
    "2026-41": { occupied: 12, free: 8 },
    "2026-43": { occupied: 14, free: 6 },
    "2026-50": { occupied: 9, free: 11 },
  },
  additional_pickup_days: 1,
  special_instructions: "<p>Key in the mailbox.</p>",
  can_be_deleted: false,
});
// A Thursday that ends this month and has nothing booked.
export const THURSDAY = stationDay({
  id: "sd-thu",
  delivery_day: "sdd-thu",
  valid_from: "2026-01-19",
  valid_until: "2026-10-25",
  capacity: 10,
  capacity_by_week: null,
  pickup_time_begin: null,
  pickup_time_end: null,
  additional_pickup_days: null,
  special_instructions: null,
});
