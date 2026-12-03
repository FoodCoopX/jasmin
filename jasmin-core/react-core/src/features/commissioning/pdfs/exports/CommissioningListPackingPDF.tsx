import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import {
  articleSheetStyles,
  DayListFooter,
  DayListHeader,
  SheetAmount,
  UNIT_WIDTH,
} from "./articleSheet";
import {
  HeadedSection,
  SheetTickBox,
  type TenantInfo,
} from "./ListPDFSharedComponents";
import { rowStyle, sheetStyles } from "./sheetBase";

const styles = StyleSheet.create({
  // Room between one group and the next.
  group: {
    marginBottom: 18,
  },
  row: {
    minHeight: 24,
  },
});

// The article takes what the size, the amount and the tick leave of the
// portrait A4 page's 515 pt between its margins.
const columns = StyleSheet.create({
  article: { flex: 1, paddingRight: 6 },
  size: { width: 72, paddingLeft: 12 },
  amount: { width: 120, justifyContent: "flex-end" },
  amountLabel: { width: 120, paddingRight: UNIT_WIDTH, textAlign: "right" },
});

export interface PackingListItem {
  id?: string;
  share_article_name?: string;
  // Unit / size are resolved to display labels in the page (where the
  // option hooks are available) and passed in as plain strings, so the PDF
  // never calls hooks outside the React tree.
  unit_label?: string;
  size_label?: string;
  /** The total in the tenant's number format, without its unit. */
  total_amount_text?: string;
}

export interface PackingListGroup {
  /** Share-option label (e.g. "Gemüse"); used as the group's heading. */
  label: string;
  rows: PackingListItem[];
}

export interface CommissioningListPackingPDFProps {
  groups: PackingListGroup[];
  tenant: TenantInfo;
  year: number;
  week: number | null;
  /** The delivery day the list packs for, e.g. "Dienstag". */
  dayName: string;
  /** The tenant's decimal mark, at which the amounts line up. */
  decimalChar: string;
  /** Hide the size column when the tenant's ``show_size_column`` is off. */
  showSize?: boolean;
  t: TFunction;
}

/** A group's column labels, repeated on every page the group runs over. A
 *  farm with several share options names the group in their place over the
 *  articles. */
function ColumnLabels({
  heading,
  showSize,
  t,
}: {
  heading: string | null;
  showSize: boolean;
  t: TFunction;
}) {
  const label = sheetStyles.columnLabel;
  return (
    <View style={sheetStyles.columnLabels} fixed>
      {heading ? (
        <Text style={[articleSheetStyles.groupName, columns.article]}>
          {heading}
        </Text>
      ) : (
        <Text style={[label, columns.article]}>
          {t("commissioning.vegetables_and_fruits")}
        </Text>
      )}
      {showSize && (
        <Text style={[label, columns.size]}>{t("commissioning.size")}</Text>
      )}
      <Text style={[label, columns.amountLabel]}>
        {t("commissioning.total_amount")}
      </Text>
      <Text
        style={[label, articleSheetStyles.centered, articleSheetStyles.done]}
      >
        {t("commissioning.done")}
      </Text>
    </View>
  );
}

function PackingRow({
  item,
  last,
  showSize,
  decimalChar,
}: {
  item: PackingListItem;
  last: boolean;
  showSize: boolean;
  decimalChar: string;
}) {
  const { row } = articleSheetStyles;
  return (
    <View
      style={rowStyle(last, row, styles.row)}
      wrap={false}
    >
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
        wholeWidth={48}
        style={columns.amount}
      />
      <View style={articleSheetStyles.done}>
        <SheetTickBox />
      </View>
    </View>
  );
}

/** What to load for one delivery day, summed over every station: a group per
 *  share option, a row per article with its total. */
const CommissioningListPackingPDF = ({
  groups,
  tenant,
  year,
  week,
  dayName,
  decimalChar,
  showSize = true,
  t,
}: CommissioningListPackingPDFProps) => {
  const title = t("commissioning.commissioning_list_packing");
  const day = { year, week, dayName };
  const groupsWithRows = groups.filter((group) => group.rows.length > 0);

  return (
    <Document>
      <Page size="A4" style={sheetStyles.page}>
        <DayListHeader tenant={tenant} title={title} day={day} t={t} />
        <View>
          {groupsWithRows.map((group) => (
            <HeadedSection key={group.label} room={48} style={styles.group}>
              <ColumnLabels
                heading={groupsWithRows.length > 1 ? group.label : null}
                showSize={showSize}
                t={t}
              />
              {group.rows.map((item, index) => (
                <PackingRow
                  key={item.id ?? index}
                  item={item}
                  last={index === group.rows.length - 1}
                  showSize={showSize}
                  decimalChar={decimalChar}
                />
              ))}
            </HeadedSection>
          ))}
        </View>
        <DayListFooter title={title} day={day} t={t} />
      </Page>
    </Document>
  );
};

export default CommissioningListPackingPDF;
