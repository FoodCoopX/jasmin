/**
 * Ways to read the harvest list's printed sheet from the props the page hands
 * its PDF document.
 */
import type {
  HarvestSheetAmount,
  HarvestSheetRow,
} from "@features/commissioning/utils/harvestSheet";

const amountText = (side: HarvestSheetAmount | null, unit: string) =>
  side
    ? `${side.amount.whole}${side.amount.fraction} ${unit}${side.packagingUnits ? ` / ${side.packagingUnits}` : ""}`
    : "";

/** The printed sheet's rows from top to bottom, each as article | shares |
 *  resellers | amount per PU | crate | note | plot | bed, an amount with its
 *  PUs after a slash, "—" for nothing. */
export function printedSheet(rows: unknown): string[] {
  return (rows as HarvestSheetRow[]).map((row) =>
    [
      row.article,
      amountText(row.shares, row.unitLabel),
      amountText(row.resellers, row.unitLabel),
      row.amountPerPu ? `${row.amountPerPu.whole}${row.amountPerPu.fraction}` : "",
      row.crate,
      row.note,
      row.plot,
      row.bed,
    ]
      .map((cell) => cell || "—")
      .join(" | "),
  );
}
