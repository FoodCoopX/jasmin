/* eslint-disable react-refresh/only-export-components --
   react-pdf renders the documents built from these blocks to a file on
   demand, not into the page, so there is no mounted component for Fast
   Refresh to keep. */
import { StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { TFunction } from "i18next";

import type { PackingBoxesMatrixColumn } from "@shared/api/generated/models";
import { getShareTypeVariationSizeLabelPure } from "@hooks/index";
import { getShareSizeLabelOrEmpty } from "@features/commissioning/utils/sizeLabel";
import { pdfTheme } from "./pdfTheme";
import { sheetStyles } from "./sheetBase";

/**
 * The building blocks of the printed box-combination matrices — the pickup
 * list, the packing list of the boxes and the tour lists: the width and
 * orientation maths, the columns grouped by their base share type, and the
 * group row that names each share type over its columns.
 */

const { sheet } = pdfTheme.colors;

const styles = StyleSheet.create({
  groupRow: {
    flexDirection: "row",
  },
  groupCell: {
    paddingHorizontal: 4.5,
  },
  groupName: {
    paddingBottom: 3,
    borderBottomWidth: 0.75,
    borderBottomColor: sheet.accent,
    textAlign: "center",
  },
});

/** A combination column's left rule: a share type's first column stands off
 *  from the type before it, its other columns get only a faint guide. */
export const comboEdge = (firstOfShareType: boolean) => ({
  borderLeftWidth: 0.75,
  borderLeftColor: firstOfShareType ? sheet.groupRule : sheet.guide,
});

/** The keys of the columns that open their share type's group. */
export const groupFirstKeys = (groups: ComboGroup[]): Set<string> =>
  new Set(groups.flatMap((group) => group.cols.slice(0, 1).map((col) => col.key)));

/** A box/share count for a matrix cell: blank when the value is empty, null,
 *  or zero; otherwise the integer as a string. */
export function formatComboCount(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return "";
  return String(n);
}

/** An add-on as a combination's header names it: its share type's short name
 *  and, where it comes in sizes, its size ("Brot·M"). */
export function comboAddOnLabel(
  addOn: PackingBoxesMatrixColumn["add_ons"][number],
  t: TFunction,
): string {
  const size = getShareSizeLabelOrEmpty(addOn.size, (code) =>
    getShareTypeVariationSizeLabelPure(code, t),
  );
  return size
    ? `${addOn.share_type_short_name}·${size}`
    : addOn.share_type_short_name;
}

/** A combination's base size, or a dash for one without a base box. */
export const comboBaseLabel = (
  column: PackingBoxesMatrixColumn,
  t: TFunction,
): string =>
  column.base_variation_id
    ? getShareTypeVariationSizeLabelPure(column.base_size, t)
    : "—";

// A4 content width = page width − 2×40pt horizontal padding (the sheets'
// ``spacing.page``).
const A4_PORTRAIT_CONTENT = 595.28 - 80; // ≈ 515pt
const A4_LANDSCAPE_CONTENT = 841.89 - 80; // ≈ 762pt

export type PdfOrientation = "portrait" | "landscape";

/**
 * Per-combination column width (pt) for a page, given the DOCUMENT's chosen
 * orientation. Combos are never stretched past ``comboIdeal`` — when a page has
 * few combos the flex name/note column absorbs the slack instead — and shrink
 * to fill exactly when there are many (the flex column holds at
 * ``flexMinWidth``), so the table always fits the page at any combo count.
 */
export function comboColumnWidth({
  orientation,
  comboCount,
  fixedWidth,
  flexMinWidth,
  comboIdeal = 64,
}: {
  orientation: PdfOrientation;
  comboCount: number;
  /** Total pt of the fixed (non-combo, non-flex) columns. */
  fixedWidth: number;
  /** Min pt reserved for the flex name/note column. */
  flexMinWidth: number;
  comboIdeal?: number;
}): number {
  const content =
    orientation === "portrait" ? A4_PORTRAIT_CONTENT : A4_LANDSCAPE_CONTENT;
  const perCombo =
    (content - fixedWidth - flexMinWidth) / Math.max(comboCount, 1);
  return perCombo >= comboIdeal ? comboIdeal : perCombo;
}

/**
 * Choose the page orientation from the WIDEST page (``maxComboCount``) so every
 * page of the document shares one orientation: portrait while its combos still
 * fit at a readable ``comboMin``, else landscape.
 */
export function pickComboOrientation({
  maxComboCount,
  fixedWidth,
  flexMinWidth,
  comboMin = 42,
}: {
  maxComboCount: number;
  fixedWidth: number;
  flexMinWidth: number;
  comboMin?: number;
}): PdfOrientation {
  const perComboPortrait =
    (A4_PORTRAIT_CONTENT - fixedWidth - flexMinWidth) /
    Math.max(maxComboCount, 1);
  return perComboPortrait >= comboMin ? "portrait" : "landscape";
}

export interface ComboGroup {
  id: string;
  name: string;
  cols: PackingBoxesMatrixColumn[];
}

/** Group consecutive combination columns by their base share_type (columns
 * arrive already sorted by share_type), so a header can render a parent row
 * with the share_type short_name spanning its combinations. */
export function groupComboColumns(
  columns: PackingBoxesMatrixColumn[],
  t: TFunction,
): ComboGroup[] {
  const groups: ComboGroup[] = [];
  for (const column of columns) {
    const id = column.base_share_type_id ?? "__none__";
    const name = column.base_variation_id
      ? column.base_share_type_short_name
      : t("commissioning.no_base_combination");
    const last = groups[groups.length - 1];
    if (last && last.id === id) last.cols.push(column);
    else groups.push({ id, name, cols: [column] });
  }
  return groups;
}

/**
 * The row over a matrix's column labels: each base share type named in green
 * capitals over its combinations, on a green rule. The cells before and after
 * the combinations differ per sheet, so callers pass them as ``leading`` and
 * ``trailing``. It repeats on every page the table runs over.
 */
export function ComboGroupRow({
  groups,
  comboWidth,
  leading,
  trailing,
}: {
  groups: ComboGroup[];
  comboWidth: number;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.groupRow} fixed>
      {leading}
      {groups.map((group) => (
        <View
          key={group.id}
          style={[styles.groupCell, { width: comboWidth * group.cols.length }]}
        >
          <Text style={[sheetStyles.groupLabel, styles.groupName]}>
            {group.name}
          </Text>
        </View>
      ))}
      {trailing}
    </View>
  );
}
