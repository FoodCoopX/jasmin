// Configuration > Payments: the members' billing, due day, SEPA Direct Debit
// and payment cycles where the farm runs subscriptions; where it imports its
// weekly share amounts, only the bank account its resellers' invoices print.

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SettingsCategory } from "@features/configuration/components/SettingsRenderer";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

const settings = vi.hoisted(() => ({}) as Record<string, unknown>);

vi.mock("@hooks/index", async () => {
  const { makeUseTenantMock } = await import("@/test/tenantMock");
  const tenant = makeUseTenantMock({
    getSetting: (key: string, defaultValue?: unknown) =>
      key in settings ? settings[key] : defaultValue,
  });
  return { useTenant: () => tenant };
});

// The page's cards and fields, as it hands them to the shared settings page,
// with the card it adds after them.
vi.mock("@features/configuration/components/SettingsPage", () => ({
  default: ({
    settingsConfig,
    extraAfter,
  }: {
    settingsConfig: SettingsCategory[];
    extraAfter?: React.ReactNode;
  }) => (
    <ul>
      {settingsConfig.map((category) => (
        <li key={category.category} data-testid={`card-${category.category}`}>
          {category.settings.map((setting) => setting.key).join(",")}
        </li>
      ))}
      {extraAfter}
    </ul>
  ),
}));

vi.mock("@features/configuration/components/PaymentCyclesCard", () => ({
  default: () => <div data-testid="payment-cycles" />,
}));

import ConfigurationPayments from "../ConfigurationPayments";

beforeEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
});

describe("ConfigurationPayments", () => {
  it("sets up the members' billing and SEPA Direct Debit where the farm runs subscriptions", () => {
    render(<ConfigurationPayments />);

    expect(screen.getByTestId("card-billing_strategy")).toBeInTheDocument();
    expect(screen.getByTestId("card-billing_due")).toBeInTheDocument();
    expect(screen.getByTestId("card-sepa")).toHaveTextContent(
      "iban,sepa_creditor_id,sepa_creditor_name,sepa_creditor_bic,sepa_remittance_template,sepa_collection_day_of_month",
    );
    expect(screen.getByTestId("payment-cycles")).toBeInTheDocument();
  });

  it("keeps only the bank account the resellers' invoices print where the share amounts are imported", () => {
    settings.uploads_weekly_share_amount = true;
    render(<ConfigurationPayments />);

    expect(screen.getByTestId("card-bank_account")).toHaveTextContent(
      "iban,sepa_creditor_bic",
    );
    expect(screen.queryByTestId("card-billing_strategy")).not.toBeInTheDocument();
    expect(screen.queryByTestId("card-sepa")).not.toBeInTheDocument();
    expect(screen.queryByTestId("payment-cycles")).not.toBeInTheDocument();
  });
});
