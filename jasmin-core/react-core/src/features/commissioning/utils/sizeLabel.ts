import type { TFunction } from "i18next";

import { getShareTypeVariationSizeLabelPure } from "@hooks/useShareTypeVariationSizeOptions";

/** A share's size label: its row's name where it has one, otherwise the size,
 *  or "" for a share type that comes in one size. */
export function getShareSizeLabelOrEmpty(
  size: string | null | undefined,
  getShareTypeVariationSizeLabel: (size: string) => string,
  sizeName?: string | null,
): string {
  if (sizeName) return sizeName;
  return size && size !== "ONE_SIZE"
    ? getShareTypeVariationSizeLabel(size)
    : "";
}

/** ``getShareSizeLabelOrEmpty`` for code outside components, such as the
 *  printed sheets, which is handed the translate function. */
export const getShareSizeLabelOrEmptyPure = (
  size: string | null | undefined,
  t: TFunction,
  sizeName: string | null | undefined,
): string =>
  getShareSizeLabelOrEmpty(
    size,
    (code) => getShareTypeVariationSizeLabelPure(code, t),
    sizeName,
  );

/** The size label to append to an article's name, or "" for the default size M. */
export function getSizeLabelOrEmpty(
  size: string | null | undefined,
  getVegetableSizeLabel: (size: string) => string,
): string {
  return size && size !== "M" ? getVegetableSizeLabel(size) : "";
}
