import type { TableRecord } from "@shared/tables/BasicEditableTable/types";
import { formatAmountForUnit } from "@shared/utils";
import { splitAtDecimalMark, type SplitNumber } from "./splitNumber";

/**
 * The harvest list as its printed sheet lays it out: a row per article to
 * harvest, each amount cut at its decimal mark so that the marks of a column
 * stand one under another.
 */

/** What the shares, or the resellers, need harvested of an article. */
export interface HarvestSheetAmount {
  amount: SplitNumber;
  /** The packaging units the amount fills, "" for an article without them. */
  packagingUnits: string;
}

export interface HarvestSheetRow {
  key: string;
  /** The article's name, with its size where that isn't medium. */
  article: string;
  unitLabel: string;
  shares: HarvestSheetAmount | null;
  resellers: HarvestSheetAmount | null;
  /** null for an article without packaging units. */
  amountPerPu: SplitNumber | null;
  /** "" where the row has no crate. */
  crate: string;
  note: string;
  /** "" where the forecast names no plot. */
  plot: string;
  /** "" where the forecast names no bed. */
  bed: string;
}

/** A harvest crate and how many of it the day's harvest fills. */
export interface CrateQuantity {
  crate_name: string;
  quantity: number;
}

interface SheetNumberFormat {
  format: (value: number, decimals: number) => string;
  decimalChar: string;
  /** Whether the list rounds its amounts up to full packaging units. */
  roundUpToFullPU: boolean;
}

const splitAmount = (
  value: number,
  record: TableRecord,
  numbers: SheetNumberFormat,
): SplitNumber =>
  splitAtDecimalMark(
    formatAmountForUnit(value, record.unit as string | null, numbers.format),
    numbers.decimalChar,
  );

function sideAmount(
  record: TableRecord,
  suffix: "_share_content" | "_order_content",
  numbers: SheetNumberFormat,
): HarvestSheetAmount | null {
  const total = Number(record[`computed_total_amount${suffix}`]);
  if (!(total > 0)) return null;
  const packagingUnits = Number(record[`computed_amount_pu${suffix}`]);
  return {
    amount: splitAmount(total, record, numbers),
    // Whole once rounded up to full PUs, otherwise to one decimal, as the
    // table writes them.
    packagingUnits:
      packagingUnits > 0
        ? numbers.format(packagingUnits, numbers.roundUpToFullPU ? 0 : 1)
        : "",
  };
}

function sheetRow(
  record: TableRecord,
  numbers: SheetNumberFormat,
): HarvestSheetRow {
  const amountPerPu = Number(record.computed_amount_per_pu);
  return {
    key: String(record.id),
    article: String(record.computed_article_with_size ?? ""),
    unitLabel: String(record.computed_unit_label ?? ""),
    shares: sideAmount(record, "_share_content", numbers),
    resellers: sideAmount(record, "_order_content", numbers),
    amountPerPu:
      amountPerPu > 0 ? splitAmount(amountPerPu, record, numbers) : null,
    crate: (record.harvesting_crate_name as string | null) ?? "",
    note: String(record.computed_note_line ?? ""),
    plot: (record.forecast_plot_name as string | null) ?? "",
    bed:
      record.forecast_bed_number == null
        ? ""
        : String(record.forecast_bed_number),
  };
}

/** The sheet's rows from the harvest list's computed rows, in their order. */
export function buildHarvestSheetRows(
  records: TableRecord[],
  numbers: SheetNumberFormat,
): HarvestSheetRow[] {
  return records.map((record) => sheetRow(record, numbers));
}

/** The rows of one plot, "" for those whose forecast names none. */
export interface HarvestSheetPlot {
  plot: string;
  rows: HarvestSheetRow[];
}

/** The rows by plot, each plot and its rows in the order the rows come: the
 *  harvesting list hands them over sorted by plot, then bed. */
export function groupHarvestSheetByPlot(
  rows: HarvestSheetRow[],
): HarvestSheetPlot[] {
  const byPlot = new Map<string, HarvestSheetRow[]>();
  rows.forEach((row) => {
    const plotRows = byPlot.get(row.plot);
    if (plotRows) plotRows.push(row);
    else byPlot.set(row.plot, [row]);
  });
  return Array.from(byPlot, ([plot, plotRows]) => ({ plot, rows: plotRows }));
}
