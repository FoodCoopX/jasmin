/**
 * @vitest-environment node
 *
 * Lays the two sheets printed for a station out with the real react-pdf engine
 * and its fonts: a station's long pickup list runs onto further pages, and a
 * members' notice with many shares onto a further page, no card split.
 */
import { pdf } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import type { PackingBoxesMatrixColumn } from "@shared/api/generated/models";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === "string" ? fallback : key,
    i18n: { language: "de", changeLanguage: () => Promise.resolve() },
  }),
  Trans: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  initReactI18next: { type: "3rdParty", init: () => {} },
}));

// The size labels are read through the hooks barrel, which loads the app's
// i18n setup; that touches ``document`` and has no place in Node.
vi.mock("@shared/i18n", () => ({
  default: { t: (key: string) => key, language: "de", on: () => {} },
}));

import { pageTexts } from "../../__tests__/pdfPageText";
import DeliveryStationDetailsPDF from "../DeliveryStationDetailsPDF";
import StationContentsPDF from "../StationContentsPDF";

const t = ((key: string) => key) as unknown as TFunction;

const TENANT = {
  name: "Green Acres",
  logoUrl: null,
  email: "office@example.test",
  phone: "+49 30 1234567",
};
const SHEET_DATE = { week: 41, weekday: "Tuesday", date: "06.10.2026" };

async function layout(document: ReactElement) {
  const blob = await pdf(document).toBlob();
  const text = Buffer.from(await blob.arrayBuffer()).toString("latin1");
  return {
    isPdf: text.startsWith("%PDF-"),
    pages: (text.match(/\/Type \/Page\b/g) ?? []).length,
  };
}

const column = (size: string, loose = false): PackingBoxesMatrixColumn => ({
  key: `combo_veg-${size}|`,
  base_variation_id: `veg-${size}`,
  base_size: size,
  base_sort_order: 1,
  base_share_type_id: "st-veg",
  base_share_type_name: "Vegetables",
  base_share_type_short_name: "Veg",
  base_share_type_sort_index: 0,
  base_is_packed_bulk: loose,
  add_ons: [],
  count: 1,
});
const COLUMNS = [column("S"), column("M"), column("L", true)];

const stationPage = (stationName: string, members: number) => ({
  stationName,
  sheetDate: SHEET_DATE,
  columns: COLUMNS,
  rows: Array.from({ length: members }, (_, index) => ({
    id: `member-${index}`,
    name: `Member ${String(index).padStart(3, "0")}`,
    [COLUMNS[index % COLUMNS.length].key]: 1,
  })),
});

/** A notice with ``cards`` shares of six articles each, boxed and loose by
 *  turns, some of them organic, with a note or a seller here and there. */
const notice = (cards: number) => (
  <StationContentsPDF
    pages={[
      {
        key: "2-farm-shop",
        stationName: "Farm shop",
        sheetDate: SHEET_DATE,
        marksKind: true,
        organicControlNumber: "DE-ÖKO-006",
        cards: Array.from({ length: cards }, (_, card) => ({
          key: `share-${card}`,
          shareTypeName: `Share type ${card}`,
          sizeLabel: card % 3 === 0 ? "" : "M",
          loose: card % 2 === 1,
          lines: Array.from({ length: 6 }, (_, line) => ({
            key: `${card}-${line}`,
            name: `Article ${card}-${line}`,
            sizeLabel: line === 1 ? "large" : "",
            amount: "1,5",
            unit: "kg",
            note: line === 2 ? "Firm, for storing" : "",
            sellerName: line === 3 ? "Obsthof Huber" : "",
            organicStatus: line % 2 === 0 ? ("organic" as const) : null,
          })),
        })),
      },
    ]}
    tenant={TENANT}
    t={t}
  />
);

describe("station sheet layout", () => {
  it("prints a short station on one page and runs a long one onto further pages", async () => {
    const result = await layout(
      <DeliveryStationDetailsPDF
        pages={[stationPage("Farm shop", 3), stationPage("Market", 80)]}
        packingMode="MIXED"
        tenant={TENANT}
        t={t}
      />,
    );
    expect(result.isPdf).toBe(true);
    expect(result.pages).toBeGreaterThanOrEqual(3);
  }, 30_000);

  it("prints a station's short notice on one page", async () => {
    const result = await layout(notice(2));
    expect(result).toEqual({ isPdf: true, pages: 1 });
  }, 30_000);

  it("runs a notice with many shares onto a further page, every share's card whole", async () => {
    const pages = await pageTexts(notice(12));
    expect(pages.length).toBeGreaterThan(1);
    for (let card = 0; card < 12; card += 1) {
      const holding = pages.filter((page) => page.includes(`share type ${card} `));
      expect(holding).toHaveLength(1);
      // The card's last line on the same page as its head.
      expect(holding[0]).toContain(`article ${card}-5`);
    }
  }, 30_000);
});
