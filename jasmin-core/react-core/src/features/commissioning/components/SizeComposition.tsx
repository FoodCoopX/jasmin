import { useNumberFormat, useShareTypeVariationSizeOptions } from "@hooks/index";
import type { ShareSizeComponent } from "@shared/api/generated/models";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";

interface SizeCompositionProps {
  components: readonly ShareSizeComponent[];
}

/** What a composed size is made of, as "made of 2 × M + 1 × S". */
export default function SizeComposition({ components }: SizeCompositionProps) {
  const { t } = useTranslation();
  const { format } = useNumberFormat();
  const { getShareTypeVariationSizeLabel } = useShareTypeVariationSizeOptions();
  if (components.length === 0) return null;
  return (
    <span className="flex-1">
      {t("commissioning.composed_of")}
      {components.map(({ size, size_name, quantity }, index) => (
        <Fragment key={size}>
          {index > 0 ? " + " : " "}
          <span className="size-composition-part">
            {format(quantity, Number.isInteger(quantity) ? 0 : 2)} ×{" "}
            {getShareTypeVariationSizeLabel(size, size_name)}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
