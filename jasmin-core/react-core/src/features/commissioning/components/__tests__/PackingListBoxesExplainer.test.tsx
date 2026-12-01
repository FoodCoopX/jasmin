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

// What the deployment offers; a name left out is offered.
const capabilities = vi.hoisted(() => ({
  values: {} as Record<string, boolean>,
}));
vi.mock("@hooks/configuration/useCapability", () => ({
  useCapability: (name: string) => capabilities.values[name] ?? true,
}));

import PackingListBoxesExplainer from "../PackingListBoxesExplainer";

beforeEach(() => {
  capabilities.values = {};
});

describe("PackingListBoxesExplainer", () => {
  it("explains the box combinations and their count", () => {
    render(<PackingListBoxesExplainer importsShareAmounts={false} />);
    expect(screen.getByText("explainers.packing_list_boxes")).toBeInTheDocument();
  });

  it("explains the amounts per share where the share amounts are imported", () => {
    render(<PackingListBoxesExplainer importsShareAmounts />);
    expect(
      screen.getByText("explainers.packing_list_boxes_imported"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/explainers\.station_lists_in_tapir/),
    ).not.toBeInTheDocument();
  });

  it("says where the box counts are when the host keeps the delivery stations", () => {
    capabilities.values = { delivery_stations: false };
    render(<PackingListBoxesExplainer importsShareAmounts />);
    expect(
      screen.getByText(
        "explainers.packing_list_boxes_imported explainers.station_lists_in_tapir",
      ),
    ).toBeInTheDocument();
  });
});
