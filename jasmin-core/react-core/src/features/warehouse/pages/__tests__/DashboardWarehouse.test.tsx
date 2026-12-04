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
  it("shows a placeholder mark hidden from screen readers and says the section is still being built", () => {
    const { container } = render(<DashboardWarehouse />);

    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("explainers.dashboard_warehouse")).toBeInTheDocument();
  });
});
