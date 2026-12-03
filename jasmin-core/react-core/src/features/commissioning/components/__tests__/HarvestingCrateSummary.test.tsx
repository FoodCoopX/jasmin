/**
 * HarvestingCrateSummary: the harvesting crates a day needs, as a card
 * listing each crate and its number.
 */

import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import type { CrateSummaryEntry } from "@features/commissioning/hooks/useHarvestingListData";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

import HarvestingCrateSummary from "../HarvestingCrateSummary";

const CRATES: CrateSummaryEntry[] = [
  { key: "Euro crate", crate_name: "Euro crate", quantity: 14 },
  { key: "Small crate", crate_name: "Small crate", quantity: 3 },
];

describe("HarvestingCrateSummary", () => {
  it("shows a card listing each crate and its number under a title carrying the tooltip", () => {
    render(<HarvestingCrateSummary crateSummary={CRATES} />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByText("commissioning.needed_harvesting_crates")).toBeInTheDocument();
    expect(screen.getByLabelText("tooltip.needed_harvesting_crates")).toBeInTheDocument();
    expect(screen.getByText("Euro crate").parentElement).toHaveTextContent("Euro crate14");
    expect(screen.getByText("Small crate").parentElement).toHaveTextContent("Small crate3");
  });

  it("says there is no data when no crate is needed", () => {
    render(<HarvestingCrateSummary crateSummary={[]} />);

    expect(screen.getByText("table.no_data")).toBeInTheDocument();
  });
});
