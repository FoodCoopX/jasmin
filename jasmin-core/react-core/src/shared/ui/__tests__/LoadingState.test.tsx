import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

import LoadingState from "../LoadingState";

describe("LoadingState", () => {
  it("shows a spinner and tells screen readers that the area is loading", () => {
    const { container } = render(<LoadingState />);

    expect(container.querySelector(".ant-spin")).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("common.loading");
  });
});
