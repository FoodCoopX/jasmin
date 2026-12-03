import type { TFunction } from "i18next";
import type {
  PackingBoxesMatrixColumn,
  StationPickupMember,
} from "@shared/api/generated/models";
import { getShareTypeVariationSizeLabelPure } from "@hooks/useShareTypeVariationSizeOptions";
import { getShareSizeLabelOrEmpty } from "./sizeLabel";

// The landscape A4 sheet's widths in pt: the content between the 40pt page
// margins, the member's name at its narrowest, their box, and one week, which
// leaves room for initials beside the tick.
const CONTENT_WIDTH = 841.89 - 80;
export const PICKUP_WEEKS_NAME_MIN_WIDTH = 130;
export const PICKUP_WEEKS_BOX_WIDTH = 96;
export const PICKUP_WEEKS_WEEK_WIDTH = 46;

/** How many weeks one sheet runs over: as many as fit beside the names. */
export const PICKUP_WEEKS_PER_SHEET = Math.floor(
  (CONTENT_WIDTH - PICKUP_WEEKS_NAME_MIN_WIDTH - PICKUP_WEEKS_BOX_WIDTH) /
    PICKUP_WEEKS_WEEK_WIDTH,
);

const sizeLabel = (size: string, t: TFunction) =>
  getShareSizeLabelOrEmpty(size, (code) =>
    getShareTypeVariationSizeLabelPure(code, t),
  );

/** One combination as a member's box: the base share type where the farm has
 *  several, its size, and the add-ons packed in ("Gemüse M + Brot M"). */
function combinationLabel(
  column: PackingBoxesMatrixColumn,
  namesShareType: boolean,
  t: TFunction,
): string {
  const base = column.base_variation_id
    ? [
        namesShareType ? column.base_share_type_short_name : "",
        sizeLabel(column.base_size, t),
      ]
        .filter(Boolean)
        .join(" ")
    : "";
  const addOns = column.add_ons.map((addOn) =>
    [addOn.share_type_short_name, sizeLabel(addOn.size, t)]
      .filter(Boolean)
      .join(" "),
  );
  return [base, ...addOns].filter(Boolean).join(" + ");
}

/**
 * The boxes a member has, as their row names them: their usual box, from the
 * first week they have one, and for each week the boxes of that week where
 * they differ from it, else ``null``.
 */
export function memberBoxLabels(
  member: StationPickupMember,
  columns: PackingBoxesMatrixColumn[],
  t: TFunction,
): { usual: string; byWeek: (string | null)[] } {
  const columnByKey = new Map(columns.map((column) => [column.key, column]));
  const namesShareType =
    new Set(
      columns
        .filter((column) => column.base_variation_id)
        .map((column) => column.base_share_type_id),
    ).size > 1;
  const labelOf = (boxes: Record<string, number>) =>
    Object.entries(boxes)
      .flatMap(([key, count]) => {
        const column = columnByKey.get(key);
        if (!column) return [];
        const label = combinationLabel(column, namesShareType, t);
        return [count > 1 ? `${count}× ${label}` : label];
      })
      .join(", ");

  const weekLabels = member.weeks.map((week) => labelOf(week.boxes));
  const usual = weekLabels.find(Boolean) ?? "";
  return {
    usual,
    byWeek: weekLabels.map((label) => (label && label !== usual ? label : null)),
  };
}
