import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";

import {
  SheetFooter,
  SheetHeader,
  type TenantInfo,
} from "@features/commissioning/pdfs/exports/ListPDFSharedComponents";
import { pdfTheme } from "@features/commissioning/pdfs/exports/pdfTheme";
import {
  rowStyle,
  sheetStyles,
} from "@features/commissioning/pdfs/exports/sheetBase";

const { sheet } = pdfTheme.colors;

const styles = StyleSheet.create({
  employee: {
    width: 126,
    flexShrink: 0,
    paddingRight: 6,
  },
  saturdays: {
    flex: 1,
    paddingLeft: 12,
  },
  row: {
    alignItems: "baseline",
    paddingVertical: 5.25,
  },
  name: {
    fontSize: 10.5,
    fontWeight: 600,
    lineHeight: 1.3,
    color: sheet.ink,
  },
  dates: {
    fontSize: 9.75,
    lineHeight: 1.4,
    color: sheet.ink,
  },
  quiet: {
    fontWeight: 400,
    color: sheet.secondary,
  },
});

export interface SaturdayShiftsPDFRow {
  id: string;
  name: string;
  /** No longer employed; still listed for the shifts they held. */
  inactive: boolean;
  /** Formatted, in date order. */
  saturdays: { date: string; absent: boolean }[];
}

export interface SaturdayShiftsPDFProps {
  year: number;
  /** Every employee the page lists, in its order. */
  rows: SaturdayShiftsPDFRow[];
  tenant: TenantInfo;
  t: TFunction;
}

/** One employee's Saturdays as a line of dates; one they are absent on says
 *  so in words, as the sheet may be printed in black and white. A date and
 *  its mark stay on one line. */
function Saturdays({ row, t }: { row: SaturdayShiftsPDFRow; t: TFunction }) {
  if (row.saturdays.length === 0) {
    return <Text style={[styles.dates, styles.quiet]}>–</Text>;
  }
  return (
    <Text style={styles.dates}>
      {row.saturdays.map(({ date, absent }, index) => (
        <Text key={index}>
          {date}
          {absent && (
            <Text style={styles.quiet}>{` (${t("staff.absent_mark")})`}</Text>
          )}
          {index < row.saturdays.length - 1 ? ", " : ""}
        </Text>
      ))}
    </Text>
  );
}

/** The year's Saturday shifts: every employee, and the dates they work. */
const SaturdayShiftsPDF = ({ year, rows, tenant, t }: SaturdayShiftsPDFProps) => {
  const label = sheetStyles.columnLabel;
  return (
    <Document>
      <Page size="A4" style={sheetStyles.page}>
        <SheetHeader
          tenant={tenant}
          title={t("staff.saturday_shifts")}
          subtitle={String(year)}
          t={t}
        />
        <View>
          <View style={sheetStyles.columnLabels} fixed>
            <Text style={[label, styles.employee]}>{t("staff.employee")}</Text>
            <Text style={[label, styles.saturdays]}>{t("staff.saturday_shifts")}</Text>
          </View>
          {rows.map((row, index) => (
            <View
              key={row.id}
              style={rowStyle(index === rows.length - 1, styles.row)}
              wrap={false}
            >
              <Text style={[styles.employee, styles.name]}>
                {row.name}
                {row.inactive && (
                  <Text style={styles.quiet}>{` (${t("staff.inactive_mark")})`}</Text>
                )}
              </Text>
              <View style={styles.saturdays}>
                <Saturdays row={row} t={t} />
              </View>
            </View>
          ))}
        </View>
        <SheetFooter
          text={t("staff.saturday_shifts_pdf_title", { year })}
          pages="document"
          t={t}
        />
      </Page>
    </Document>
  );
};

export default SaturdayShiftsPDF;
