/**
 * useOrderingDeadline: the deadline weekday counts in the delivery's week up to
 * the delivery day itself, and in the week before after it, as the server
 * holds it.
 */
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useOrderingDeadline } from "../useOrderingDeadline";

const WEDNESDAY = 2;

function deadlineOf(
  lastDay: number,
  lastTime: string | null,
  year: number,
  week: number,
  deliveryDay: number,
) {
  const { result } = renderHook(() =>
    useOrderingDeadline(
      {
        default_last_possible_ordering_day: lastDay,
        default_last_possible_ordering_time: lastTime,
      },
      year,
      week,
      deliveryDay,
    ),
  );
  return result.current.orderingDeadline?.format("YYYY-MM-DD HH:mm");
}

describe("useOrderingDeadline", () => {
  // Week 15 of 2026 starts on Monday, 6 April.
  it("takes a day before the delivery day from the delivery's week", () => {
    expect(deadlineOf(1, "10:30", 2026, 15, WEDNESDAY)).toBe("2026-04-07 10:30");
  });

  it("takes the delivery day itself from the delivery's week", () => {
    expect(deadlineOf(2, "06:00", 2026, 15, WEDNESDAY)).toBe("2026-04-08 06:00");
  });

  it("takes a day after the delivery day from the week before", () => {
    expect(deadlineOf(4, "12:00", 2026, 15, WEDNESDAY)).toBe("2026-04-03 12:00");
  });

  it("closes at the day's end without a time", () => {
    expect(deadlineOf(4, null, 2026, 15, WEDNESDAY)).toBe("2026-04-03 23:59");
  });

  it("reaches back into the year before from the first week", () => {
    // Week 1 of 2027 starts on Monday, 4 January; a Tuesday delivery.
    expect(deadlineOf(4, "12:00", 2027, 1, 1)).toBe("2027-01-01 12:00");
  });

  it("sets no deadline while the delivery day has none", () => {
    const { result } = renderHook(() =>
      useOrderingDeadline(
        {
          default_last_possible_ordering_day: null,
          default_last_possible_ordering_time: null,
        },
        2026,
        15,
        WEDNESDAY,
      ),
    );
    expect(result.current).toEqual({
      orderingDeadline: null,
      isOrderingClosed: false,
    });
  });
});
