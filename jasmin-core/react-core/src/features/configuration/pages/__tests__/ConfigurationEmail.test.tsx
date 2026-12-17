/**
 * ConfigurationEmail: the hourly limit shows only where the deployment logs its
 * emails, since the limit counts the logged ones.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

const capabilities = vi.hoisted(() => ({}) as Record<string, boolean>);
vi.mock("@hooks/configuration/useCapability", () => ({
  useCapability: (name: string) => capabilities[name] ?? true,
}));
vi.mock("@hooks/configuration/useTenant", async () => {
  const { makeUseTenantMock } = await import("@/test/tenantMock");
  const tenant = makeUseTenantMock({ tenant: { id: "t-1", name: "Hof" } });
  return { useTenant: () => tenant };
});

vi.mock("@shared/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { email: "office@example.com" } }),
}));

const CONFIG = vi.hoisted(() => ({
  smtp_host: "mail.example.com",
  smtp_port: 587,
  from_email: "hof@example.com",
  from_name: "Hof",
  max_emails_per_hour: 1000,
  is_active: true,
  has_smtp_password: true,
  is_verified: true,
}));
vi.mock("@shared/api/generated/tenants/tenants", () => ({
  getTenantsEmailConfigListQueryKey: () => ["email-config"],
  useTenantsEmailConfigList: () => ({ data: CONFIG, isLoading: false }),
  useTenantsEmailConfigSavePartialUpdate: () => ({ mutateAsync: vi.fn() }),
  useTenantsEmailConfigTestCreate: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

import ConfigurationEmail from "../ConfigurationEmail";

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConfigurationEmail />
    </QueryClientProvider>,
  );

describe("ConfigurationEmail hourly limit", () => {
  beforeEach(() => {
    delete capabilities.email_templates;
  });

  it("shows the limit where the emails are logged", () => {
    renderPage();

    expect(screen.getByText("email_config.rate_limit_title")).toBeInTheDocument();
  });

  it("leaves it out where they aren't, and keeps the mail server settings", () => {
    capabilities.email_templates = false;
    renderPage();

    expect(
      screen.queryByText("email_config.rate_limit_title"),
    ).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("mail.example.com")).toBeInTheDocument();
    expect(
      screen.getByText("email_config.invoice_settings_title"),
    ).toBeInTheDocument();
  });
});
