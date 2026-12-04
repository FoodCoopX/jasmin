import { StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "./pdfTheme";

/**
 * What the market's price list and order list share: the PLU and name
 * columns, a product group's heading with its number in the PLU column, and
 * the rules. Both lists run to a few hundred rows, so their rows are lower
 * than a shorter sheet's.
 */

const { sheet } = pdfTheme.colors;

/** A product group of either list, by which the office narrows them both. */
export interface MarketListGroup {
  /** The group's number and name, e.g. "4 Apples"; the page picks groups by it. */
  label: string;
  /** null for the PLUs without a product group. */
  number: number | null;
  name: string;
}

export const marketListStyles = StyleSheet.create({
  columnLabels: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.accent,
  },
  columnLabel: {
    paddingBottom: 4.5,
  },
  plu: {
    width: 39,
    flexShrink: 0,
  },
  name: {
    flex: 1,
    paddingRight: 6,
  },
  // Grey rules under the rows, a green one under a group's last row: the
  // next group opens under it, and the last group closes the table.
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.rowRule,
  },
  lastOfGroup: {
    borderBottomColor: sheet.accent,
  },
  groupHeading: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.rowRule,
  },
  groupTitle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "baseline",
    paddingTop: 5,
    paddingBottom: 2,
  },
  groupNumber: {
    fontSize: 9.75,
    fontWeight: 700,
    color: sheet.accent,
  },
});
