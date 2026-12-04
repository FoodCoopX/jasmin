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

const styles = StyleSheet.create({
  unit: {
    width: 42,
    flexShrink: 0,
    textAlign: "center",
  },
  price: {
    width: 66,
    flexShrink: 0,
    paddingRight: 6,
    textAlign: "right",
  },
  // A column left blank for the stock counted or the amount to order, its
  // edge drawn down through the group headings too.
  writeIn: {
    width: 84,
    flexShrink: 0,
    alignSelf: "stretch",
    borderLeftWidth: 0.75,
    borderLeftColor: sheet.groupRule,
  },
  writeInLabel: {
    paddingTop: 6,
    paddingLeft: 9,
  },
  // Room to write the stock and the order by hand.
  row: {
    minHeight: 16,
    fontSize: 9,
    color: sheet.ink,
  },
  name: {
    fontWeight: 500,
  },
  unitValue: {
    fontSize: 8.25,
    color: sheet.secondary,
  },
});

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MarketOrderListItem {
  id: string;
  plu_number: number;
  /** The PLU's label and the week's origin. */
  name: string;
  unit_label: string;
  /** The week's gross price, formatted in the page; empty without one. */
  price_text: string;
}

export interface MarketOrderListGroup extends MarketListGroup {
  rows: MarketOrderListItem[];
}

export interface MarketOrderListPDFProps {
  groups: MarketOrderListGroup[];
  tenant: TenantInfo;
  year: number;
  week: number;
  /** The product groups the list was narrowed to. */
  subtitle?: string;
  t: TFunction;
}

// ─── Parts ──────────────────────────────────────────────────────────────────

const WriteInColumns = () => (
  <>
    <View style={styles.writeIn} />
    <View style={styles.writeIn} />
  </>
);

function ColumnLabels({ t }: { t: TFunction }) {
  const label = [sheetStyles.columnLabel, list.columnLabel];
  return (
    <View style={list.columnLabels} fixed>
      <Text style={[...label, list.plu]}>{t("commissioning.plu_number")}</Text>
      <Text style={[...label, list.name]}>{t("commissioning.market_label")}</Text>
      <Text style={[...label, styles.unit]}>{t("commissioning.unit")}</Text>
      <Text style={[...label, styles.price]}>{t("commissioning.gross_price")}</Text>
      <Text style={[...label, styles.writeIn, styles.writeInLabel]}>
        {t("commissioning.in_stock")}
      </Text>
      <Text style={[...label, styles.writeIn, styles.writeInLabel]}>
        {t("commissioning.order_amount")}
      </Text>
    </View>
  );
}

function OrderRow({ item, last }: { item: MarketOrderListItem; last: boolean }) {
  return (
    <View
      style={[list.row, styles.row, ...(last ? [list.lastOfGroup] : [])]}
      wrap={false}
    >
      <Text style={list.plu}>{item.plu_number}</Text>
      <Text style={[list.name, styles.name]}>{item.name}</Text>
      <Text style={[styles.unit, styles.unitValue]}>{item.unit_label}</Text>
      <Text style={styles.price}>{item.price_text}</Text>
      <WriteInColumns />
    </View>
  );
}

// ─── Component ──────────────────────────────────────────────────────────────

/** The market's order form for a week: every PLU by product group with the
 *  week's price, and blank columns for the stock counted and the amount to
 *  order. */
const MarketOrderListPDF = ({
  groups,
  tenant,
  year,
  week,
  subtitle,
  t,
}: MarketOrderListPDFProps) => {
  const listName = t("commissioning.market_order_list");
  const groupsWithRows = groups.filter((group) => group.rows.length > 0);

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
          <ColumnLabels t={t} />
          {groupsWithRows.map((group) => (
            <HeadedSection key={group.label} room={54}>
              <GroupHeading group={group}>
                <WriteInColumns />
              </GroupHeading>
              {group.rows.map((item, index) => (
                <OrderRow
                  key={item.id}
                  item={item}
                  last={index === group.rows.length - 1}
                />
              ))}
            </HeadedSection>
          ))}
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

export default MarketOrderListPDF;
