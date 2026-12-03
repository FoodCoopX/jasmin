import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import {
  articleSheetStyles as styles,
  DayListFooter,
  DayListHeader,
  SheetAmount,
  UNIT_WIDTH,
} from "./articleSheet";
import { SheetTickBox, type TenantInfo } from "./ListPDFSharedComponents";
import { rowStyle, sheetStyles } from "./sheetBase";

// The "article · amount · note · done" list the washing and the cleaning
// worksheets print; the two differ only in their title.

// The columns across the portrait A4 page's 515 pt between its margins; the
// note takes what the others leave.
const columns = StyleSheet.create({
  article: { width: 180, paddingRight: 6 },
  amount: { width: 96 },
  amountLabel: { width: 96, paddingRight: UNIT_WIDTH, textAlign: "right" },
  note: { flex: 1, paddingLeft: 18 },
});

export interface ArticleAmountTickItem {
  id?: number | string;
  computed_article_with_size?: string;
  note?: string;
  /** The total in the tenant's number format, without its unit; "" for
   *  none. */
  computed_total_amount_text?: string;
  computed_unit_label?: string;
}

export interface ArticleAmountTickListPDFProps {
  data: ArticleAmountTickItem[];
  tenant: TenantInfo;
  year: number;
  week: number;
  dayName: string;
  /** The tenant's decimal mark, at which the amounts line up. */
  decimalChar: string;
  /** The list's name: washing or cleaning list. */
  titleKey: string;
  t: TFunction;
}

function ColumnLabels({ t }: { t: TFunction }) {
  const label = sheetStyles.columnLabel;
  return (
    <View style={sheetStyles.columnLabels} fixed>
      <Text style={[label, columns.article]}>
        {t("commissioning.vegetables_and_fruits")}
      </Text>
      <Text style={[label, columns.amountLabel]}>
        {t("commissioning.amount")}
      </Text>
      <Text style={[label, columns.note]}>{t("commissioning.note")}</Text>
      <Text style={[label, styles.centered, styles.done]}>
        {t("commissioning.done")}
      </Text>
    </View>
  );
}

const ArticleAmountTickListPDF = ({
  data,
  tenant,
  year,
  week,
  dayName,
  decimalChar,
  titleKey,
  t,
}: ArticleAmountTickListPDFProps) => {
  const title = t(titleKey);
  const day = { year, week, dayName };
  return (
    <Document>
      <Page size="A4" style={sheetStyles.page}>
        <DayListHeader tenant={tenant} title={title} day={day} t={t} />
        <View>
          <ColumnLabels t={t} />
          {data.map((item, index) => (
            <View
              key={item.id ?? index}
              style={rowStyle(index === data.length - 1, styles.row)}
              wrap={false}
            >
              <View style={columns.article}>
                <Text style={styles.article}>
                  {item.computed_article_with_size ?? ""}
                </Text>
              </View>
              <SheetAmount
                text={item.computed_total_amount_text ?? ""}
                unit={item.computed_unit_label ?? ""}
                decimalChar={decimalChar}
                wholeWidth={48}
                style={columns.amount}
              />
              <View style={columns.note}>
                <Text style={styles.note}>{item.note ?? ""}</Text>
              </View>
              <View style={styles.done}>
                <SheetTickBox />
              </View>
            </View>
          ))}
        </View>
        <DayListFooter title={title} day={day} t={t} />
      </Page>
    </Document>
  );
};

export default ArticleAmountTickListPDF;
