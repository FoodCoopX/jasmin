/**
 * MarketOrderListPDF: the market's order form for a week, every PLU by product
 * group with the week's price and blank columns for the stock and the order.
 */
import { render, screen } from "@testing-library/react";
import type { TFunction } from "i18next";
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

vi.mock("@react-pdf/renderer", async (importOriginal) => {
  const { pdfDomPrimitives } = await import(
    "@features/commissioning/pdfs/__tests__/pdfDomPrimitives"
  );
  return {
    ...(await importOriginal<typeof import("@react-pdf/renderer")>()),
    ...pdfDomPrimitives(),
  };
});

import { styleOf } from "@features/commissioning/pdfs/__tests__/pdfDomPrimitives";
import MarketOrderListPDF, {
  type MarketOrderListPDFProps,
} from "../MarketOrderListPDF";
import { pdfTheme } from "../pdfTheme";

const t = ((key: string) => key) as unknown as TFunction;
const { sheet } = pdfTheme.colors;

const GROUPS: MarketOrderListPDFProps["groups"] = [
  {
    label: "4 Apples",
    number: 4,
    name: "Apples",
    rows: [
      { id: "plu-101", plu_number: 101, name: "Elstar apple DE", unit_label: "kg", price_text: "3,49 €" },
      { id: "plu-110", plu_number: 110, name: "Boskoop apple", unit_label: "kg", price_text: "" },
    ],
  },
  { label: "15 Bread", number: 15, name: "Bread", rows: [] },
];

const renderList = (subtitle?: string) =>
  render(
    <MarketOrderListPDF
      groups={GROUPS}
      tenant={{ name: "Sunny Acre Farm", logoUrl: null }}
      year={2026}
      week={47}
      subtitle={subtitle}
      t={t}
    />,
  );

const rowOf = (name: string) => screen.getByText(name).closest("[data-wrap='false']")!;

describe("MarketOrderListPDF", () => {
  it("heads the page with the farm, the list's name, the picked groups and the week", () => {
    renderList("Picked groups");
    for (const text of ["Sunny Acre Farm", "commissioning.market_order_list", "Picked groups", "47", "2026"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(
      screen.getByText("commissioning.market_order_list · commissioning.KW 47/2026"),
    ).toBeInTheDocument();
  });

  it("prints the groups that have PLUs and each PLU's unit and price", () => {
    renderList();
    expect(screen.getByText("Apples").parentElement!.textContent).toBe("4Apples");
    expect(screen.queryByText("Bread")).not.toBeInTheDocument();
    expect(rowOf("Elstar apple DE").textContent).toBe("101Elstar apple DEkg3,49 €");
    expect(rowOf("Boskoop apple").textContent).toBe("110Boskoop applekg");
  });

  it("leaves a column for the stock and one for the order on every row, its edges drawn through the group heading", () => {
    const { container } = renderList();
    const labels = container.querySelector("[data-fixed='true']")!;
    expect(labels.textContent).toContain("commissioning.in_stock");
    expect(labels.textContent).toContain("commissioning.order_amount");
    const cells = [...rowOf("Boskoop apple").children];
    expect(cells).toHaveLength(6);
    for (const cell of cells.slice(4)) {
      expect(cell.textContent).toBe("");
      expect(styleOf(cell)).toMatchObject({ borderLeftColor: sheet.groupRule });
    }
    const heading = screen.getByText("Apples").closest("[data-fixed='true']")!;
    expect(
      [...heading.children].slice(1).map((cell) => styleOf(cell).borderLeftColor),
    ).toEqual([sheet.groupRule, sheet.groupRule]);
  });
});
