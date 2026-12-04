/**
 * SaturdayShiftsPDF: every employee, and beside them the dates of their
 * Saturday shifts.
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
import { pdfTheme } from "@features/commissioning/pdfs/exports/pdfTheme";
import SaturdayShiftsPDF from "../SaturdayShiftsPDF";

const t = ((key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key) as unknown as TFunction;
const { sheet } = pdfTheme.colors;

const ROWS = [
  {
    id: "emp-anna",
    name: "Anna",
    inactive: false,
    saturdays: [
      { date: "17.01.", absent: false },
      { date: "11.04.", absent: true },
    ],
  },
  { id: "emp-ben", name: "Ben", inactive: true, saturdays: [] },
];

const renderSheet = () =>
  render(
    <SaturdayShiftsPDF
      year={2026}
      rows={ROWS}
      tenant={{ name: "Sunny Acre Farm", logoUrl: null }}
      t={t}
    />,
  );

const rowOf = (name: string) =>
  screen.getByText(name, { exact: false }).closest("[data-wrap='false']")!;

describe("SaturdayShiftsPDF", () => {
  it("heads the page with the farm, the list's name and the year, and names both in the foot", () => {
    renderSheet();
    expect(screen.getByText("Sunny Acre Farm")).toBeInTheDocument();
    expect(screen.getAllByText("staff.saturday_shifts")).toHaveLength(2);
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(
      screen.getByText('staff.saturday_shifts_pdf_title {"year":2026}'),
    ).toBeInTheDocument();
  });

  it("prints each employee with their Saturdays, an absence in words beside its date", () => {
    renderSheet();
    expect(rowOf("Anna").textContent).toBe(
      "Anna17.01., 11.04. (staff.absent_mark)",
    );
    expect(styleOf(screen.getByText("(staff.absent_mark)"))).toMatchObject({
      color: sheet.secondary,
    });
  });

  it("marks an inactive employee and prints a dash where there is no Saturday shift", () => {
    renderSheet();
    expect(rowOf("Ben").textContent).toBe("Ben (staff.inactive_mark)–");
  });
});
