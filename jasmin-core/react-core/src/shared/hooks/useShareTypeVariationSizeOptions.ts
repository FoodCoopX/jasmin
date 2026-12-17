import type { TFunction } from "i18next";
import { useCallback } from "react";

import { createEnumOptionsHook } from "./internal/createEnumOptionsHook";

const SHARE_TYPE_VARIATION_SIZE_OPTIONS = {
  XS: "XS",
  S: "S",
  M: "M",
  L: "L",
  XL: "XL",
  XXL: "XXL",
  HALF: "HALF",
  FULL: "FULL",
  ONE_SIZE: "ONE_SIZE",
} as const;

const labels: Record<keyof typeof SHARE_TYPE_VARIATION_SIZE_OPTIONS, string> = {
  XS: "commissioning.XS",
  S: "commissioning.S",
  M: "commissioning.M",
  L: "commissioning.L",
  XL: "commissioning.XL",
  XXL: "commissioning.XXL",
  HALF: "commissioning.HALF",
  FULL: "commissioning.FULL",
  ONE_SIZE: "commissioning.ONE_SIZE",
};

const { useEnumOptions, getLabelPure } = createEnumOptionsHook(
  SHARE_TYPE_VARIATION_SIZE_OPTIONS,
  (value, t) => t(labels[value]),
  // Multi-value lookup: split on comma, translate each, rejoin.
  (value, opts) =>
    !value
      ? ""
      : value
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => opts.find((o) => o.value === s)?.label ?? s)
          .join(", "),
);

/**
 * The label getters show a size to a person by its row's name, the
 * variation's ``size_name``, where the office or a host gave it one, and by
 * the translated size code otherwise. A name is shown as written: it never
 * goes through the comma-separated lookup of several codes.
 */
export const useShareTypeVariationSizeOptions = () => {
  const { options, getLabel } = useEnumOptions();
  const getShareTypeVariationSizeLabel = useCallback(
    (size: string, sizeName?: string | null): string =>
      sizeName ? sizeName : getLabel(size),
    [getLabel],
  );
  return {
    SHARE_TYPE_VARIATION_SIZE_OPTIONS,
    shareTypeVariationSizeOptions: options,
    getShareTypeVariationSizeLabel,
  };
};

/** Pure (non-hook) label getter — safe inside ``pdf()`` rendering, where
 * hooks can't run. Same name rule and multi-value handling as the hook
 * version. */
export const getShareTypeVariationSizeLabelPure = (
  value: string,
  t: TFunction,
  sizeName?: string | null,
): string => (sizeName ? sizeName : getLabelPure(value, t));

