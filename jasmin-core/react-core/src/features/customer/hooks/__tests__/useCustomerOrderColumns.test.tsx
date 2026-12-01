/**
 * Tier-4 seam test for ``useCustomerOrderColumns``.
 *
 * The hook builds the AntD column list for the customer's offers table:
 * article (with its sort and description under it), per PU, price (the first
 * tier, the further tiers under it), the amount cell and the saved line's
 * net total.
 *
 * Boundary mocks: every helper hook is replaced with a tiny synchronous
 * implementation so we can predict the rendered strings exactly.
 */

import { render, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Mocks ───────────────────────────────────────────────────────────────────

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: unknown) =>
      key === "commissioning.tier"
        ? `from ${(options as { tier: number }).tier} PU`
        : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

vi.mock("@hooks/configuration/useCurrency", () => ({
  useCurrency: () => ({
    currencySymbol: "€",
    formatCurrency: (n: number) => `${n.toFixed(2)} €`,
  }),
}));

vi.mock("@hooks/useNumberFormat", () => ({
  useNumberFormat: () => ({
    format: (n: number, d: number) => n.toFixed(d),
  }),
}));

vi.mock("@hooks/useUnitOptions", () => ({
  useUnitOptions: () => ({
    getUnitLabel: (u: string) => (u === "kg" ? "KG" : u),
  }),
}));

vi.mock("@hooks/useVegetableSizeOptions", () => ({
  useVegetableSizeOptions: () => ({
    getVegetableSizeLabel: (s: string) => (s === "L" ? "Large" : s),
  }),
}));

vi.mock("@features/customer/components/OrderAmountCell", () => ({
  default: ({
    record,
    isReadOnly,
  }: {
    record: Record<string, unknown>;
    isReadOnly: boolean;
  }) => (
    <div
      data-testid="order-amount-cell"
      data-offer-id={record.id as string}
      data-read-only={String(isReadOnly)}
    />
  ),
}));

import { useCustomerOrderColumns } from "../useCustomerOrderColumns";

// ── Helpers ─────────────────────────────────────────────────────────────────

type ColRender = (value: unknown, record: Record<string, unknown>) => unknown;
type ColumnDescriptor = { key: string; render?: ColRender };

function makeParams(
  overrides: Partial<Parameters<typeof useCustomerOrderColumns>[0]> = {},
) {
  return {
    finalTiers: [1, 3, 5],
    orderAmounts: {} as Record<string, number>,
    saving: false,
    isReadOnly: false,
    orderLocked: false,
    stockErrors: {},
    onAmountChange: vi.fn(),
    onSubmit: vi.fn(),
    ...overrides,
  };
}

function columns(
  overrides: Partial<Parameters<typeof useCustomerOrderColumns>[0]> = {},
) {
  const { result } = renderHook(() =>
    useCustomerOrderColumns(makeParams(overrides)),
  );
  return result.current as unknown as ColumnDescriptor[];
}

/** Pull a column out of the result by ``key``. */
function findCol(cols: ColumnDescriptor[], key: string): ColumnDescriptor {
  const col = cols.find((c) => c.key === key);
  if (!col) throw new Error(`column not found: ${key}`);
  return col;
}

/** Renders a column's cell and returns its container. */
function renderCell(
  col: ColumnDescriptor,
  value: unknown,
  record: Record<string, unknown>,
) {
  return render(<>{col.render!(value, record) as React.ReactNode}</>).container;
}

beforeEach(() => {
  vi.clearAllMocks();
});

it("lists article, per PU, price, amount and line total, in that order", () => {
  expect(columns().map((c) => c.key)).toEqual([
    "share_article_name",
    "amount_per_pu",
    "price",
    "order_col",
    "line_total",
  ]);
});

// ── Article column ──────────────────────────────────────────────────────────

describe("article column", () => {
  const articleCol = () => findCol(columns(), "share_article_name");

  it("renders just the name when size is missing", () => {
    expect(renderCell(articleCol(), "Carrots", { id: "x" }).textContent).toBe(
      "Carrots",
    );
  });

  it('treats size "M" as the default and omits it from the name', () => {
    expect(
      renderCell(articleCol(), "Carrots", { id: "x", size: "M" }).textContent,
    ).toBe("Carrots");
  });

  it("appends a size suffix when size is something other than M", () => {
    expect(
      renderCell(articleCol(), "Carrots", { id: "x", size: "L" }).textContent,
    ).toBe("Carrots, Large");
  });

  it("falls back to record.share_article_name when offer_share_article_name is missing", () => {
    expect(
      renderCell(articleCol(), null, { id: "x", share_article_name: "Beets" })
        .textContent,
    ).toBe("Beets");
  });

  it("puts the sort and description on a muted second line", () => {
    const cell = renderCell(articleCol(), "Carrots", {
      id: "x",
      sort: "Nantes",
      description: "long & sweet",
    });
    expect(cell.querySelector(".customer-order-cell-detail")?.textContent).toBe(
      "Nantes long & sweet",
    );
  });

  it("adds no second line without a sort or description", () => {
    const cell = renderCell(articleCol(), "Carrots", { id: "x" });
    expect(cell.querySelector(".customer-order-cell-detail")).toBeNull();
  });
});

// ── Per-PU column ───────────────────────────────────────────────────────────

describe("per-PU column", () => {
  const perPuCol = () => findCol(columns(), "amount_per_pu");

  it("gives a whole amount without decimals, and its unit", () => {
    expect(renderCell(perPuCol(), "2.00", { unit: "kg" }).textContent).toBe(
      "2 KG",
    );
  });

  it("gives a fractional amount with two decimals", () => {
    expect(renderCell(perPuCol(), "12.5", { unit: "kg" }).textContent).toBe(
      "12.50 KG",
    );
  });

  it("emits a dash when amount_per_pu is missing", () => {
    expect(renderCell(perPuCol(), "", {}).textContent).toBe("-");
  });
});

// ── Price column ────────────────────────────────────────────────────────────

describe("price column", () => {
  const priceCell = (
    record: Record<string, unknown>,
    finalTiers = [1, 3, 5],
  ) => renderCell(findCol(columns({ finalTiers }), "price"), undefined, record);

  it("shows the first tier's price per the article's own unit", () => {
    const cell = priceCell({ unit: "kg", price_1: "1.50" });
    expect(cell.firstElementChild?.textContent).toBe("1.50 €/KG");
  });

  it("lists each further tier that has a price under it", () => {
    const cell = priceCell({
      unit: "kg",
      price_1: "1.50",
      price_2: "1.20",
      price_3: "1.00",
    });
    const tiers = [...cell.querySelectorAll(".customer-order-cell-detail")].map(
      (line) => line.textContent,
    );
    expect(tiers).toEqual(["from 3 PU 1.20 €/KG", "from 5 PU 1.00 €/KG"]);
  });

  it("leaves out a tier without a price", () => {
    const cell = priceCell({
      unit: "kg",
      price_1: "1.50",
      price_2: "0",
      price_3: "1.00",
    });
    const tiers = [...cell.querySelectorAll(".customer-order-cell-detail")].map(
      (line) => line.textContent,
    );
    expect(tiers).toEqual(["from 5 PU 1.00 €/KG"]);
  });

  it("lists no further tier while the farm prices by one tier", () => {
    const cell = priceCell(
      { unit: "kg", price_1: "1.50", price_2: "1.20" },
      [1],
    );
    expect(cell.querySelector(".customer-order-cell-detail")).toBeNull();
  });

  it("emits a dash when the first tier has no price", () => {
    const cell = priceCell({ unit: "kg", price_1: null });
    expect(cell.firstElementChild?.textContent).toBe("-");
  });
});

// ── Amount column ───────────────────────────────────────────────────────────

describe("amount column", () => {
  const amountCell = (
    overrides: Partial<Parameters<typeof useCustomerOrderColumns>[0]> = {},
  ) =>
    renderCell(findCol(columns(overrides), "order_col"), undefined, {
      id: "offer-7",
    }).querySelector("[data-testid='order-amount-cell']");

  it("renders OrderAmountCell wired with the row record", () => {
    expect(amountCell()?.getAttribute("data-offer-id")).toBe("offer-7");
  });

  it("keeps the amounts editable while ordering is open", () => {
    expect(amountCell()?.getAttribute("data-read-only")).toBe("false");
  });

  it("freezes the amounts once the week is read-only", () => {
    expect(
      amountCell({ isReadOnly: true })?.getAttribute("data-read-only"),
    ).toBe("true");
  });

  it("freezes the amounts once the order is locked", () => {
    expect(
      amountCell({ orderLocked: true })?.getAttribute("data-read-only"),
    ).toBe("true");
  });
});

// ── Line total column ───────────────────────────────────────────────────────

describe("line total column", () => {
  const totalCell = (record: Record<string, unknown>) =>
    renderCell(findCol(columns(), "line_total"), undefined, record).textContent;

  it("shows a saved line's net total with its rabatt", () => {
    // 12 kg × 2.00 € less 10 % = 21.60 €
    expect(
      totalCell({
        order_content_id: "oc-1",
        amount: "12.000",
        price_per_unit: "2.00",
        rabatt: "10",
      }),
    ).toBe("21.60 €");
  });

  it("shows a dash for an offer without a saved line", () => {
    expect(totalCell({ order_content_id: null, price_1: "2.00" })).toBe("-");
  });
});
