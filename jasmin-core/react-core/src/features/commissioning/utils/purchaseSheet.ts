import { splitAtDecimalMark, type SplitNumber } from "./splitNumber";

/**
 * The purchase list as its printed sheet lays it out: a row per article to
 * order, the amount per packaging unit and the packaging units to order each
 * cut at the decimal mark, so that the marks of a column stand one under
 * another.
 */

export interface PurchaseSheetRow {
  key: string;
  /** The article's name, with its size where that isn't medium. */
  article: string;
  unitLabel: string;
  /** null for an article without an amount per packaging unit. */
  amountPerPu: SplitNumber | null;
  /** The packaging units to order; null where there are none. */
  packagingUnits: SplitNumber | null;
  note: string;
}

interface SheetNumberFormat {
  format: (value: number, decimals: number) => string;
  decimalChar: string;
}

/** The sheet's rows from the purchase list's computed rows, in their order. */
export function buildPurchaseSheetRows(
  records: Record<string, unknown>[],
  numbers: SheetNumberFormat,
): PurchaseSheetRow[] {
  const split = (value: number) =>
    value > 0
      ? splitAtDecimalMark(numbers.format(value, 2), numbers.decimalChar)
      : null;
  return records.map((record, index) => ({
    key: String(record.id ?? record.key ?? index),
    article: String(record.computed_article_with_size ?? ""),
    unitLabel: String(record.computed_unit_label ?? ""),
    amountPerPu: split(Number(record.amount_per_pu)),
    packagingUnits: split(Number(record.computed_total_purchase_list_amount)),
    note: (record.note as string | null) ?? "",
  }));
}
