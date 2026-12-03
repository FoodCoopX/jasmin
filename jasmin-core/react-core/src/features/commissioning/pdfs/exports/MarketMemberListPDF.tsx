import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { TFunction } from "i18next";
import {
  SheetFooter,
  SheetHeader,
  SheetTickBox,
  type TenantInfo,
} from "./ListPDFSharedComponents";
import { pdfTheme } from "./pdfTheme";
import { sheetStyles } from "./sheetBase";

const { sheet } = pdfTheme.colors;

const columns = StyleSheet.create({
  lastName: { width: 174, flexShrink: 0, paddingRight: 6 },
  firstName: { flex: 1 },
  number: { width: 42, flexShrink: 0, textAlign: "right" },
  tick: { width: 66, flexShrink: 0, alignItems: "center" },
});

const styles = StyleSheet.create({
  centered: { textAlign: "center" },
  // Low rows, so a few hundred members fit on a handful of pages. A name
  // under a new initial gets a firmer rule above it than the hairline
  // between the names of one initial.
  row: {
    minHeight: 15.5,
    fontSize: 9.75,
    color: sheet.ink,
  },
  beforeNewInitial: { borderBottomColor: sheet.groupRule },
  lastName: { fontWeight: 600 },
  number: { fontWeight: 500 },
});

// ─── Types ──────────────────────────────────────────────────────────────────

export interface MarketMemberListItem {
  id: string;
  /** The last name, or the company's name for a member without one. */
  last_name: string;
  first_name: string;
  member_number: number;
}

export interface MarketMemberListPDFProps {
  /** In the order to print, by last name. */
  members: MarketMemberListItem[];
  tenant: TenantInfo;
  /** The day it's printed, formatted in the page. */
  asOf: string;
  t: TFunction;
}

const initialOf = (member: MarketMemberListItem | undefined) =>
  member?.last_name.charAt(0).toLocaleUpperCase("de") ?? "";

function ruleUnder(members: MarketMemberListItem[], index: number) {
  if (index === members.length - 1) return [sheetStyles.lastRow];
  return initialOf(members[index + 1]) !== initialOf(members[index])
    ? [styles.beforeNewInitial]
    : [];
}

// ─── Component ──────────────────────────────────────────────────────────────

/** The current members for the market stand, with a box to tick each. */
const MarketMemberListPDF = ({
  members,
  tenant,
  asOf,
  t,
}: MarketMemberListPDFProps) => {
  const listName = t("commissioning.market_member_list");
  const asOfText = t("commissioning.market_member_list_as_of", { date: asOf });
  const label = sheetStyles.columnLabel;
  return (
    <Document>
      <Page size="A4" style={sheetStyles.page}>
        <SheetHeader tenant={tenant} title={listName} subtitle={asOfText} t={t} />
        <View>
          <View style={sheetStyles.columnLabels} fixed>
            <Text style={[label, columns.lastName]}>{t("members.last_name")}</Text>
            <Text style={[label, columns.firstName]}>{t("members.first_name")}</Text>
            <Text style={[label, columns.number]}>{t("members.member_number")}</Text>
            <Text style={[label, columns.tick, styles.centered]}>
              {t("commissioning.market_member_list_ticked")}
            </Text>
          </View>
          {members.map((member, index) => (
            <View
              key={member.id}
              style={[sheetStyles.row, styles.row, ...ruleUnder(members, index)]}
              wrap={false}
            >
              <Text style={[columns.lastName, styles.lastName]}>
                {member.last_name}
              </Text>
              <Text style={columns.firstName}>{member.first_name}</Text>
              <Text style={[columns.number, styles.number]}>
                {member.member_number}
              </Text>
              <View style={columns.tick}>
                <SheetTickBox />
              </View>
            </View>
          ))}
        </View>
        <SheetFooter text={`${listName} · ${asOfText}`} pages="document" t={t} />
      </Page>
    </Document>
  );
};

export default MarketMemberListPDF;
