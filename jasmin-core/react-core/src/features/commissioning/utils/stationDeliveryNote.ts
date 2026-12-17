import type {
  DeliveryStation,
  PackingBoxesMatrixColumn,
} from "@shared/api/generated/models";

/** What a station's delivery note needs beyond the pickup list's own page:
 *  who sends the boxes, the farm's organic control number, and which crate
 *  each share size is packed in. */
export interface StationDeliveryNoteDetails {
  sender: string[];
  /** "" where the farm doesn't document its organic certification. */
  organicControlNumber: string;
  /** The crate's name by share size id; a size without a crate is missing. */
  crateNameOfVariation: Record<string, string>;
}

export interface CrateCount {
  name: string;
  count: number;
}

/** A combination lies loose when its base size is packed loose; one without a
 *  base, when all its add-ons are. */
export function combinationIsLoose(column: PackingBoxesMatrixColumn): boolean {
  if (column.base_variation_id) return column.base_is_packed_bulk;
  return (
    column.add_ons.length > 0 &&
    column.add_ons.every((addOn) => addOn.is_packed_bulk)
  );
}

/** The size whose crate a combination's boxes go out in: the base where it is
 *  boxed, else the first boxed add-on; none where everything lies loose. */
export function crateVariationOf(
  column: PackingBoxesMatrixColumn,
): string | null {
  if (column.base_variation_id && !column.base_is_packed_bulk) {
    return column.base_variation_id;
  }
  return column.add_ons.find((addOn) => !addOn.is_packed_bulk)?.variation_id ?? null;
}

/** What a delivery note lists of a station's combinations: only their boxed
 *  sizes, as loose goods go out without one. A combination that lies loose
 *  entirely drops out, and combinations whose boxed sizes are the same add up
 *  into one, in the order they first come. */
export function deliveredBoxes(
  columns: PackingBoxesMatrixColumn[],
): PackingBoxesMatrixColumn[] {
  const boxes = new Map<string, PackingBoxesMatrixColumn>();
  for (const column of columns) {
    const baseIsBoxed = Boolean(column.base_variation_id) && !column.base_is_packed_bulk;
    const addOns = column.add_ons.filter((addOn) => !addOn.is_packed_bulk);
    if (column.count === 0 || (!baseIsBoxed && addOns.length === 0)) continue;
    const base = baseIsBoxed ? column.base_variation_id : null;
    const key = `${base ?? ""}|${addOns.map((addOn) => addOn.variation_id).join("-")}`;
    const box = boxes.get(key);
    if (box) {
      box.count += column.count;
      continue;
    }
    boxes.set(key, {
      ...column,
      key,
      base_variation_id: base,
      ...(baseIsBoxed
        ? {}
        : { base_size: "", base_size_name: "", base_share_type_name: "" }),
      add_ons: addOns,
    });
  }
  return [...boxes.values()];
}

/** The crates a station's boxes go out in, a count per crate in the order the
 *  combinations first use them. Boxes of a size without a crate count for
 *  none. */
export function stationCrates(
  columns: PackingBoxesMatrixColumn[],
  crateNameOfVariation: Record<string, string>,
): CrateCount[] {
  const counts = new Map<string, number>();
  for (const column of columns) {
    const variation = crateVariationOf(column);
    const name = variation ? crateNameOfVariation[variation] : undefined;
    if (!name || !column.count) continue;
    counts.set(name, (counts.get(name) ?? 0) + column.count);
  }
  return [...counts].map(([name, count]) => ({ name, count }));
}

/** A party's lines on a delivery note: its name, street, and ZIP code with
 *  city, leaving out what is empty. */
export function addressLines(
  name: string | null | undefined,
  address: string | null | undefined,
  zipCode: string | null | undefined,
  city: string | null | undefined,
): string[] {
  const place = [zipCode, city].filter(Boolean).join(" ");
  return [name, address, place].filter((line): line is string => Boolean(line));
}

/** The station as a delivery note addresses it: its company name where it
 *  has one, else the name the lists show. */
export const stationRecipient = (
  station: DeliveryStation & { label: string },
): string[] =>
  addressLines(
    station.company_name || station.label,
    station.address,
    station.zip_code,
    station.city,
  );
