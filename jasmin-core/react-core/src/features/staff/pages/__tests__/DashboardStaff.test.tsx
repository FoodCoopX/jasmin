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

import DashboardStaff from "../DashboardStaff";

describe("DashboardStaff", () => {
  it("shows only a placeholder icon that says the page is coming", () => {
    const { container } = render(<DashboardStaff />);

    expect(
      screen.getByRole("img", { name: "common.coming_soon" }),
    ).toBeInTheDocument();
    expect(container.textContent).toBe("");
  });
});
