import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import {
  articleSheetStyles,
  DayListFooter,
  DayListHeader,
  SheetAmount,
  UNIT_WIDTH,
  type ListDay,
} from "./articleSheet";
import { SheetTickBox, type TenantInfo } from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { rowStyle, sheetStyles } from "./sheetBase";

const styles = StyleSheet.create({
  station: { gap: 3, marginBottom: 15 },
  stationName: {
    fontSize: 18,
    fontWeight: 700,
    letterSpacing: -0.2,
    color: pdfTheme.colors.sheet.ink,
  },
});

// The columns across the portrait A4 page's 515 pt between its margins; the
// note takes what the others leave.
const columns = StyleSheet.create({
  article: { width: 180, paddingRight: 6 },
  size: { width: 72, paddingLeft: 12 },
  amount: { width: 108 },
  amountLabel: { width: 108, paddingRight: UNIT_WIDTH, textAlign: "right" },
  note: { flex: 1, paddingLeft: 18 },
});

export interface PackingListBulkItem {
  id?: string | number;
  share_article_name?: string;
  unit_label?: string;
  size_label?: string;
  total_amount?: number;
  /** The total as the page shows it, in the tenant's number format. */
  total_amount_text?: string;
  note?: string;
}

/** One station's list, starting a page of its own. */
export interface PackingListBulkPage {
  deliveryStationName?: string;
  data: PackingListBulkItem[];
}

export interface PackingListBulkPDFProps {
  pages: PackingListBulkPage[];
  tenant: TenantInfo;
  year: number;
  week: number | null;
  dayName: string;
  /** The tenant's decimal mark, at which the amounts line up. */
  decimalChar: string;
  /** Hide the size column when the tenant's ``show_size_column`` is off. */
  showSize?: boolean;
  t: TFunction;
}

function ColumnLabels({ showSize, t }: { showSize: boolean; t: TFunction }) {
  const label = sheetStyles.columnLabel;
  return (
    <View style={sheetStyles.columnLabels} fixed>
      <Text style={[label, columns.article]}>
        {t("commissioning.vegetables_and_fruits")}
      </Text>
      {showSize && (
        <Text style={[label, columns.size]}>{t("commissioning.size")}</Text>
      )}
      <Text style={[label, columns.amountLabel]}>
        {t("commissioning.total_amount")}
      </Text>
      <Text style={[label, columns.note]}>{t("commissioning.note")}</Text>
      <Text
        style={[label, articleSheetStyles.centered, articleSheetStyles.done]}
      >
        {t("commissioning.done")}
      </Text>
    </View>
  );
}

function BulkRow({
  item,
  last,
  showSize,
  decimalChar,
}: {
  item: PackingListBulkItem;
  last: boolean;
  showSize: boolean;
  decimalChar: string;
}) {
  const { row } = articleSheetStyles;
  return (
    <View style={rowStyle(last, row)} wrap={false}>
      <View style={columns.article}>
        <Text style={articleSheetStyles.article}>
          {item.share_article_name ?? ""}
        </Text>
      </View>
      {showSize && (
        <View style={columns.size}>
          <Text style={articleSheetStyles.size}>{item.size_label ?? ""}</Text>
        </View>
      )}
      <SheetAmount
        text={item.total_amount_text ?? ""}
        unit={item.unit_label ?? ""}
        decimalChar={decimalChar}
        wholeWidth={60}
        style={columns.amount}
      />
      <View style={columns.note}>
        <Text style={articleSheetStyles.note}>{item.note ?? ""}</Text>
      </View>
      <View style={articleSheetStyles.done}>
        <SheetTickBox />
      </View>
    </View>
  );
}

function StationPage({
  page,
  tenant,
  title,
  day,
  decimalChar,
  showSize,
  t,
}: {
  page: PackingListBulkPage;
  tenant: TenantInfo;
  title: string;
  day: ListDay;
  decimalChar: string;
  showSize: boolean;
  t: TFunction;
}) {
  return (
    <Page size="A4" style={sheetStyles.page}>
      <DayListHeader tenant={tenant} title={title} day={day} t={t} />
      {page.deliveryStationName && (
        <View style={styles.station}>
          <Text style={sheetStyles.columnLabel}>
            {t("commissioning.delivery_station")}
          </Text>
          <Text style={styles.stationName}>{page.deliveryStationName}</Text>
        </View>
      )}
      <View>
        <ColumnLabels showSize={showSize} t={t} />
        {page.data.map((item, index) => (
          <BulkRow
            key={item.id ?? index}
            item={item}
            last={index === page.data.length - 1}
            showSize={showSize}
            decimalChar={decimalChar}
          />
        ))}
      </View>
      {/* Every page a station's list runs onto names its station, and counts
          through the station's own pages. */}
      <DayListFooter
        title={title}
        day={day}
        pages="station"
        pagePrefix={page.deliveryStationName}
        t={t}
      />
    </Page>
  );
}

/** What each station gets loose on one delivery day: a page per station, a
 *  row per article with its total. */
const PackingListBulkPDF = ({
  pages,
  tenant,
  year,
  week,
  dayName,
  decimalChar,
  showSize = true,
  t,
}: PackingListBulkPDFProps) => {
  const title = t("commissioning.packing_list_bulk");
  const day = { year, week, dayName };
  return (
    <Document>
      {/* A fixed list, built once per download: the index is a stable key. */}
      {pages.map((page, pageIndex) => (
        <StationPage
          key={pageIndex}
          page={page}
          tenant={tenant}
          title={title}
          day={day}
          decimalChar={decimalChar}
          showSize={showSize}
          t={t}
        />
      ))}
    </Document>
  );
};

export default PackingListBulkPDF;
