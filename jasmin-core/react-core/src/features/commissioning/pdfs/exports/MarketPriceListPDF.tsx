import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import {
  HeadedSection,
  SheetFooter,
  SheetHeader,
  type TenantInfo,
} from "./ListPDFSharedComponents";
import { GroupHeading } from "./marketListSheet";
import {
  marketListStyles as list,
  type MarketListGroup,
} from "./marketListStyles";
import { pdfTheme } from "./pdfTheme";
import { sheetStyles } from "./sheetBase";

const { sheet } = pdfTheme.colors;

// Narrower than the page, so each price sits close to its name; the legend
// takes the room beside the table on the first page.
const TABLE_WIDTH = 335;
const LEGEND_GAP = 24;

const styles = StyleSheet.create({
  table: {
    width: TABLE_WIDTH,
  },
  priceLabel: {
    width: 90,
    paddingRight: 42,
    textAlign: "right",
  },
  row: {
    minHeight: 14.5,
    fontSize: 9,
    color: sheet.ink,
  },
  price: {
    width: 90,
    flexDirection: "row",
    flexShrink: 0,
  },
  amount: {
    width: 48,
    textAlign: "right",
  },
  unit: {
    width: 42,
    paddingLeft: 3,
    color: sheet.muted,
  },
  legend: {
    position: "absolute",
    top: 15,
    left: TABLE_WIDTH + LEGEND_GAP,
    right: 0,
    fontSize: 9,
    lineHeight: 1.33,
    color: sheet.muted,
  },
});

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MarketPriceListItem {
  id: string;
  plu_number: number;
  /** The PLU's label and the week's origin. */
  name: string;
  /** Gross price, formatted in the page with its currency, e.g. "3,49 €". */
  price_text: string;
  /** The unit the price is per, e.g. "kg". */
  unit_label: string;
  /** Printed in bold: the price or the origin changed since last week. */
  is_changed: boolean;
}

export interface MarketPriceListGroup extends MarketListGroup {
  rows: MarketPriceListItem[];
}

export interface MarketPriceListPDFProps {
  groups: MarketPriceListGroup[];
  tenant: TenantInfo;
  year: number;
  week: number;
  /** What the list was narrowed to, e.g. "Changed prices only · 4 Apples". */
  subtitle?: string;
  t: TFunction;
}

// ─── Parts ──────────────────────────────────────────────────────────────────

function ColumnLabels({ t }: { t: TFunction }) {
  const label = [sheetStyles.columnLabel, list.columnLabel];
  return (
    <View style={list.columnLabels} fixed>
      <Text style={[...label, list.plu]}>{t("commissioning.plu_number")}</Text>
      <Text style={[...label, list.name]}>{t("commissioning.market_label")}</Text>
      <Text style={[...label, styles.priceLabel]}>
        {t("commissioning.gross_price")}
      </Text>
    </View>
  );
}

function PriceRow({ item, last }: { item: MarketPriceListItem; last: boolean }) {
  const weight = { fontWeight: item.is_changed ? 700 : 400 };
  return (
    <View
      style={[list.row, styles.row, weight, ...(last ? [list.lastOfGroup] : [])]}
      wrap={false}
    >
      <Text style={list.plu}>{item.plu_number}</Text>
      <Text style={list.name}>{item.name}</Text>
      <View style={styles.price}>
        <Text style={styles.amount}>{item.price_text}</Text>
        <Text style={styles.unit}>{`/${item.unit_label}`}</Text>
      </View>
    </View>
  );
}

// ─── Component ──────────────────────────────────────────────────────────────

/** The week's prices by product group, the column labels repeated on each
 *  page; a price or origin that changed since last week is printed bold, and
 *  a line beside the table says so. */
const MarketPriceListPDF = ({
  groups,
  tenant,
  year,
  week,
  subtitle,
  t,
}: MarketPriceListPDFProps) => {
  const listName = t("commissioning.market_price_list");
  const groupsWithRows = groups.filter((group) => group.rows.length > 0);
  const anyChanged = groupsWithRows.some((group) =>
    group.rows.some((row) => row.is_changed),
  );

  return (
    <Document>
      <Page size="A4" style={sheetStyles.page}>
        <SheetHeader
          tenant={tenant}
          title={listName}
          subtitle={subtitle}
          sheetDate={{ week, date: String(year) }}
          t={t}
        />
        <View>
          <View style={styles.table}>
            <ColumnLabels t={t} />
            {groupsWithRows.map((group) => (
              <HeadedSection key={group.label} room={54}>
                <GroupHeading group={group} />
                {group.rows.map((item, index) => (
                  <PriceRow
                    key={item.id}
                    item={item}
                    last={index === group.rows.length - 1}
                  />
                ))}
              </HeadedSection>
            ))}
          </View>
          {anyChanged && (
            <Text style={styles.legend}>
              {t("commissioning.market_price_list_changed_legend")}
            </Text>
          )}
        </View>
        <SheetFooter
          text={`${listName} · ${t("commissioning.KW")} ${week}/${year}`}
          pages="document"
          t={t}
        />
      </Page>
    </Document>
  );
};

export default MarketPriceListPDF;
