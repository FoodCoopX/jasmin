/**
 * DashboardCommissioning: the commissioning dashboard is a placeholder with a
 * heart icon and an info box that points to the menu.
 */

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

import DashboardCommissioning from "../DashboardCommissioning";

describe("DashboardCommissioning", () => {
  it("shows the heart icon and points to the week's work in the menu", () => {
    render(<DashboardCommissioning />);

    expect(screen.getByRole("img", { name: "heart" })).toBeInTheDocument();
    expect(screen.getByText("explainers.dashboard_commissioning")).toBeInTheDocument();
  });
});
