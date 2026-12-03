import { Switch } from "antd";
import type { ReactNode } from "react";
import { useId } from "react";
import { HiddenIcon, VisibleIcon } from "@shared/icons";
import ToolTipIcon from "./ToolTipIcon";

export interface LabeledSwitchProps {
  value: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  /** If true, render a visible / hidden eye inside the switch. */
  withEyeIcons?: boolean;
  /** Optional tooltip rendered next to the label via `ToolTipIcon`. */
  tooltip?: string;
  size?: "default" | "small";
  disabled?: boolean;
  loading?: boolean;
  id?: string;
  /** Id of an element that describes the switch (``aria-describedby``). */
  describedBy?: string;
  /** Spacing between switch and label. */
  gap?: number | string;
}

export default function LabeledSwitch({
  value,
  onChange,
  label,
  withEyeIcons = false,
  tooltip,
  size,
  disabled,
  loading,
  id,
  describedBy,
  gap = 8,
}: LabeledSwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;

  return (
    <div className="flex-center-y" style={{ gap }}>
      <Switch
        id={switchId}
        checked={value}
        onChange={onChange}
        size={size}
        disabled={disabled}
        loading={loading}
        aria-describedby={describedBy}
        checkedChildren={withEyeIcons ? <VisibleIcon /> : undefined}
        unCheckedChildren={withEyeIcons ? <HiddenIcon /> : undefined}
      />
      <label htmlFor={switchId} style={{ cursor: disabled ? "not-allowed" : "pointer" }}>
        {label}
        {tooltip && <ToolTipIcon title={tooltip} />}
      </label>
    </div>
  );
}
