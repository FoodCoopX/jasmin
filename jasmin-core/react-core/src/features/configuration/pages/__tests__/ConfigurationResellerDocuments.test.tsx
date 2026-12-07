// Configuration > Reseller documents: the farm's VAT ID and its email for
// orders sit above the documents' settings, as every reseller document prints
// them.

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@features/configuration/components/SettingsPage", () => ({
  default: ({ extraBefore }: { extraBefore?: React.ReactNode }) => (
    <div>{extraBefore}</div>
  ),
}));

vi.mock("@features/configuration/components/TenantFieldCard", () => ({
  default: ({ field, label }: { field: string; label: string }) => (
    <div data-testid={`tenant-field-${field}`}>{label}</div>
  ),
}));

import ConfigurationResellerDocuments from "../ConfigurationResellerDocuments";

describe("ConfigurationResellerDocuments", () => {
  it("offers the farm's VAT ID and its email for orders", () => {
    render(<ConfigurationResellerDocuments />);

    expect(screen.getByTestId("tenant-field-uid")).toHaveTextContent(
      "tenant.organization.uid",
    );
    expect(screen.getByTestId("tenant-field-email_for_orders")).toHaveTextContent(
      "tenant.email_for_orders",
    );
  });
});
