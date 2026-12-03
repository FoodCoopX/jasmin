/**
 * DashboardCommissioning: the commissioning dashboard is a placeholder with a
 * decorative placeholder mark and an info box that points to the menu.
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
  it("shows a placeholder mark hidden from screen readers and points to the week's work in the menu", () => {
    const { container } = render(<DashboardCommissioning />);

    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("explainers.dashboard_commissioning")).toBeInTheDocument();
  });
});
