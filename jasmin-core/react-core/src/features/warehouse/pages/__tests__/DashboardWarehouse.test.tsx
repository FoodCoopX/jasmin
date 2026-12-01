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

import DashboardWarehouse from "../DashboardWarehouse";

describe("DashboardWarehouse", () => {
  it("shows a heart icon and says the section is still being built", () => {
    render(<DashboardWarehouse />);

    expect(screen.getByRole("img", { name: "heart" })).toBeInTheDocument();
    expect(screen.getByText("explainers.dashboard_warehouse")).toBeInTheDocument();
  });
});
