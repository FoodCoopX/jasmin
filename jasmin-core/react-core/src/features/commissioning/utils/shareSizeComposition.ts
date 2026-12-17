import { periodsOverlap } from "@shared/tables";

interface SizeRow {
  size?: string;
  variation_type?: string;
  valid_from?: string | null;
  valid_until?: string | null;
}

/** A composed size is packed as the physical sizes it is made of. */
export const isComposedSize = (row: SizeRow) =>
  row.variation_type === "virtual";

const period = ({ valid_from, valid_until }: SizeRow) => ({
  valid_from,
  valid_until,
});

/**
 * The rows of a share type's sizes that ``row`` can be packed from: every
 * physical row of another size. A size with a composed row running at the same
 * time as ``row`` is left out, as the backend refuses it.
 */
export function possibleComponents<T extends SizeRow>(
  rows: readonly T[],
  row: SizeRow,
): T[] {
  const composedSizes = new Set(
    rows
      .filter(
        (other) =>
          isComposedSize(other) && periodsOverlap(period(other), period(row)),
      )
      .map((other) => other.size),
  );
  return rows.filter(
    (other) =>
      other.size !== row.size &&
      !isComposedSize(other) &&
      !composedSizes.has(other.size),
  );
}
