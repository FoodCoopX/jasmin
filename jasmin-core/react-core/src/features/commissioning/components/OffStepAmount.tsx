import { Tooltip } from "antd";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNumberFormat } from "@hooks/useNumberFormat";
import { useUnitOptions } from "@hooks/useUnitOptions";
import { WarningIcon } from "@shared/icons";
import { decimalsOf } from "../utils/packingStep";
import "./OffStepAmount.css";

interface OffStepAmountProps {
  /** The amount as the cell shows it. */
  children: ReactNode;
  /** The article's packing step in the row's unit. */
  step: number;
  unit: string | undefined;
}

/** A planned amount the article's packing step doesn't divide, such as a third
 *  of a lettuce: marked, with the step it comes in. */
export default function OffStepAmount({ children, step, unit }: OffStepAmountProps) {
  const { t } = useTranslation();
  const { format } = useNumberFormat();
  const { getUnitLabel } = useUnitOptions();
  const hint = t("commissioning.packing_step.off_step", {
    step: `${format(step, decimalsOf(step))} ${unit ? getUnitLabel(unit) : ""}`.trim(),
  });
  return (
    <span className="amount-off-step">
      {children}
      <Tooltip title={hint}>
        <span className="amount-off-step__mark" role="img" aria-label={hint}>
          <WarningIcon />
        </span>
      </Tooltip>
    </span>
  );
}
