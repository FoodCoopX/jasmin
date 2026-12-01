/**
 * useMemberDeliveryChangeRules: whether a member may change one of their own
 * deliveries — up to its deadline, and only where the share type grants jokers
 * or donation jokers or the farm allows station changes.
 */
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ShareDelivery } from "@shared/api/generated/models";

const settings = vi.hoisted(() => ({ values: {} as Record<string, unknown> }));

vi.mock("@hooks/index", () => ({
  useTenant: () => ({
    getSetting: (key: string, defaultValue?: unknown) =>
      key in settings.values ? settings.values[key] : defaultValue,
  }),
}));

import { useMemberDeliveryChangeRules } from "../useMemberDeliveryChangeRules";

const delivery = (over: Partial<ShareDelivery>): ShareDelivery =>
  ({
    member_change_deadline: "2026-04-12",
    amount_of_jokers: 2,
    amount_of_donation_jokers: 0,
    ...over,
  }) as ShareDelivery;

const rules = () => renderHook(() => useMemberDeliveryChangeRules()).result.current;

beforeEach(() => {
  settings.values = {};
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 3, 12, 12, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useMemberDeliveryChangeRules", () => {
  it("lets a member take a joker up to and including the deadline day", () => {
    expect(rules().canChange(delivery({}))).toBe(true);

    vi.setSystemTime(new Date(2026, 3, 13, 8, 0));
    expect(rules().canChange(delivery({}))).toBe(false);
  });

  it("offers nothing without a deadline", () => {
    expect(rules().canChange(delivery({ member_change_deadline: null }))).toBe(
      false,
    );
  });

  it("offers nothing where neither jokers nor station changes are on", () => {
    expect(rules().canChange(delivery({ amount_of_jokers: 0 }))).toBe(false);

    settings.values = { uses_jokers: false };
    expect(rules().canChange(delivery({}))).toBe(false);
  });

  it("offers the station change on its own when the farm allows it", () => {
    settings.values = { allows_delivery_station_change: true };

    const current = rules();
    expect(current.allowsStationChange).toBe(true);
    expect(current.canChange(delivery({ amount_of_jokers: 0 }))).toBe(true);
  });

  it("offers donation jokers only while the farm uses jokers", () => {
    const withDonations = delivery({
      amount_of_jokers: 0,
      amount_of_donation_jokers: 1,
    });

    settings.values = { uses_donation_jokers: true };
    expect(rules().offersDonationJokers(withDonations)).toBe(true);
    expect(rules().canChange(withDonations)).toBe(true);

    settings.values = { uses_jokers: false, uses_donation_jokers: true };
    expect(rules().offersDonationJokers(withDonations)).toBe(false);
  });

  it("offers only station days of active stations whose own deadline is ahead", () => {
    const week16 = delivery({ year: 2026, delivery_week: 16 });
    const stationDay = (dayNumber: number, active = true) => ({
      delivery_day_number: String(dayNumber),
      delivery_station_is_active: active,
    });

    // Wednesday the 15th: its deadline is today, Sunday the 12th.
    expect(rules().mayPickStationDay(stationDay(2), week16)).toBe(true);
    // Monday the 13th: its deadline was Friday the 10th.
    expect(rules().mayPickStationDay(stationDay(0), week16)).toBe(false);
    expect(rules().mayPickStationDay(stationDay(2, false), week16)).toBe(false);
  });
});
