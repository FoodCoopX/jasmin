// Configuration > Subscriptions: which settings show for which other settings.
// The reservation hold governs every draft subscription, so it shows whether
// or not the waiting list is on; the donation jokers are a part of the joker
// system, so they show only while it is on; and the default donation jokers
// are saved under the field the backend keeps them in.

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type {
  SettingConfig,
  SettingsCategory,
} from "@features/configuration/components/SettingsRenderer";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

// The settings the page hands to the shared settings page.
const page = vi.hoisted(() => ({ settings: [] as SettingConfig[] }));

vi.mock("@features/configuration/components/SettingsPage", () => ({
  default: ({ settingsConfig }: { settingsConfig: SettingsCategory[] }) => {
    page.settings = settingsConfig.flatMap((category) => category.settings);
    return null;
  },
}));

import ConfigurationSubscriptions from "../ConfigurationSubscriptions";

function setting(key: string): SettingConfig {
  render(<ConfigurationSubscriptions />);
  const found = page.settings.find((entry) => entry.key === key);
  if (!found) throw new Error(`no setting ${key}`);
  return found;
}

/** Whether a setting shows while the others hold these values. */
const showsWith = (key: string, values: Record<string, unknown>) => {
  const { visibleIf } = setting(key);
  return visibleIf
    ? visibleIf((name: string, defaultValue?: unknown) =>
        name in values ? values[name] : defaultValue,
      )
    : true;
};

describe("ConfigurationSubscriptions", () => {
  it("shows the reservation hold with the waiting list off too", () => {
    expect(
      showsWith("reservation_ttl_days", {
        allows_waiting_list_for_subscriptions: false,
      }),
    ).toBe(true);
  });

  it("shows the donation jokers only while the farm uses jokers", () => {
    expect(showsWith("uses_donation_jokers", { uses_jokers: true })).toBe(true);
    expect(showsWith("uses_donation_jokers", { uses_jokers: false })).toBe(false);
    expect(
      showsWith("default_amount_of_additional_donation_jokers", {
        uses_jokers: false,
        uses_donation_jokers: true,
      }),
    ).toBe(false);
  });

  it("shows the members' deadline while jokers or station changes are on", () => {
    const key = "member_changes_deadline_days_before_delivery";
    expect(
      showsWith(key, {
        uses_jokers: true,
        allows_delivery_station_change: false,
      }),
    ).toBe(true);
    expect(
      showsWith(key, {
        uses_jokers: false,
        allows_delivery_station_change: true,
      }),
    ).toBe(true);
    expect(
      showsWith(key, {
        uses_jokers: false,
        allows_delivery_station_change: false,
      }),
    ).toBe(false);
  });

  it("offers the members' station change switch", () => {
    expect(setting("allows_delivery_station_change").type).toBe("checkbox");
  });

  it("keeps the default donation jokers under the backend's field", () => {
    expect(
      showsWith("default_amount_of_additional_donation_jokers", {
        uses_jokers: true,
        uses_donation_jokers: true,
      }),
    ).toBe(true);
    render(<ConfigurationSubscriptions />);
    expect(
      page.settings.some(
        (entry) => entry.key === "default_amount_of_donation_jokers",
      ),
    ).toBe(false);
  });
});
