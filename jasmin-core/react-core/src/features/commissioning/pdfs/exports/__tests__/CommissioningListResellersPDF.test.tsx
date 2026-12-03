import { render, screen } from "@testing-library/react";
import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { CommissioningListResellersEntry } from "@shared/api/generated/models";

// The PDF primitives render as plain DOM so the document's text can be read.
vi.mock("@react-pdf/renderer", async (importOriginal) => {
  const passThrough = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  );
  return {
    ...(await importOriginal<typeof import("@react-pdf/renderer")>()),
    Document: passThrough,
    Page: passThrough,
    View: passThrough,
    Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
    Image: () => null,
  };
});

vi.mock("@hooks/index", () => ({
  useUnitOptions: () => ({ getUnitLabel: (unit: string) => unit }),
  useVegetableSizeOptions: () => ({
    getVegetableSizeLabel: (size: string) =>
      ({ L: "large", S: "small" })[size] ?? size,
  }),
}));

import CommissioningListResellersPDF from "../CommissioningListResellersPDF";

const t = ((key: string) => key) as unknown as TFunction;

const content = (
  overrides: Partial<
    CommissioningListResellersEntry["order"]["contents"][number]
  >,
) => ({
  id: "content-1",
  share_article_id: "article-1",
  share_article_name: "Carrots",
  organic_status: null,
  amount: 10,
  amount_per_pu: 2,
  size: "M",
  unit: "kg",
  sort: null,
  note: "",
  ...overrides,
});

const renderPdf = (
  contents: CommissioningListResellersEntry["order"]["contents"],
) =>
  render(
    <CommissioningListResellersPDF
      data={[
        {
          id: "reseller-1",
          name: "Green Grocer",
          order: { contents },
        } as unknown as CommissioningListResellersEntry,
      ]}
      tenant={{ name: "Green Acres", logoUrl: null }}
      year={2026}
      week={20}
      dayName="Tuesday"
      t={t}
    />,
  );

describe("CommissioningListResellersPDF", () => {
  it("heads the sheet with the farm, the list's name and its week and day, and names them in the foot", () => {
    renderPdf([content({})]);
    for (const text of [
      "Green Acres",
      "commissioning.commissioning_list_resellers_short",
      "20",
      "Tuesday",
      "2026",
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(
      screen.getByText(
        "commissioning.commissioning_list_resellers_short · commissioning.KW 20/2026 · Tuesday",
      ),
    ).toBeInTheDocument();
  });

  it("names the reseller over its column labels", () => {
    renderPdf([content({})]);
    const name = screen.getByText("Green Grocer");
    expect(name.nextElementSibling!.textContent).toBe(
      "commissioning.amountcommissioning.vegetablecommissioning.per_pucommissioning.notecommissioning.done",
    );
  });

  it("prints the PU count, the amount, the amount per PU and the note of a line", () => {
    renderPdf([content({ note: "Wash first" })]);
    expect(screen.getByText("5,0")).toBeInTheDocument();
    expect(screen.getByText("commissioning.pu")).toBeInTheDocument();
    expect(screen.getByText("(10,0 kg)")).toBeInTheDocument();
    expect(screen.getByText("(2,00")).toBeInTheDocument();
    expect(screen.getByText("kg/commissioning.pu)")).toBeInTheDocument();
    expect(screen.getByText("Wash first")).toBeInTheDocument();
  });

  it("prints a dash and no PU label for a line without an amount per PU", () => {
    renderPdf([content({ amount_per_pu: 0 })]);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("commissioning.pu")).toBeNull();
    expect(screen.getByText("(10,0 kg)")).toBeInTheDocument();
  });
});

describe("CommissioningListResellersPDF article name", () => {
  it("prints the article's sort after its name, as the screen does", () => {
    renderPdf([content({ sort: "Nantaise" })]);
    expect(screen.getByText("Carrots Nantaise")).toBeInTheDocument();
  });

  it("prints the sort before the size", () => {
    renderPdf([content({ sort: "Nantaise", size: "L" })]);
    expect(screen.getByText("Carrots Nantaise, large")).toBeInTheDocument();
  });

  it("prints just the name without a sort or a non-default size", () => {
    renderPdf([content({ sort: null, size: "M" })]);
    expect(screen.getByText("Carrots")).toBeInTheDocument();
  });

  it("prints the size without a sort", () => {
    renderPdf([content({ sort: "", size: "L" })]);
    expect(screen.getByText("Carrots, large")).toBeInTheDocument();
  });
});
