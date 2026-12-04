/**
 * useOrderDaysTooltip: the work days' help text names washing and cleaning
 * only where the farm shows them.
 */
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const shownWorkDays = vi.hoisted(() => ({
  showsWashing: true,
  showsCleaning: true,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { context?: string }) =>
      options?.context ? `${key}_${options.context}` : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@hooks/index", () => ({
  useWashingCleaningVisibility: () => shownWorkDays,
}));

import { useOrderDaysTooltip } from "../useOrderDayConfigs";

const tooltip = () => renderHook(() => useOrderDaysTooltip()).result.current;

beforeEach(() => {
  shownWorkDays.showsWashing = true;
  shownWorkDays.showsCleaning = true;
});

describe("useOrderDaysTooltip", () => {
  it("names washing and cleaning where the farm shows both", () => {
    expect(tooltip()).toBe("tooltip.order_days");
  });

  it.each([
    [true, false, "tooltip.order_days_washing"],
    [false, true, "tooltip.order_days_cleaning"],
    [false, false, "tooltip.order_days_no_washing_cleaning"],
  ])(
    "leaves out what the farm hides (washing %s, cleaning %s)",
    (showsWashing, showsCleaning, key) => {
      shownWorkDays.showsWashing = showsWashing;
      shownWorkDays.showsCleaning = showsCleaning;

      expect(tooltip()).toBe(key);
    },
  );
});
