import type { CSSProperties } from "react";
import { Tooltip } from "antd";
import { InfoIcon } from "@shared/icons";

interface ToolTipIconProps {
  title?: string;
  fallbackText?: string;
  style?: CSSProperties;
  className?: string;
}

const ToolTipIcon = ({
  title,
  fallbackText = "Additional information",
  style,
  className,
}: ToolTipIconProps) => {
  const label = title || fallbackText;

  return (
    // ``trigger`` includes "focus" + the icon is focusable (tabIndex 0) so a
    // keyboard-only user can open the tooltip; ``aria-label`` names the icon by
    // the tooltip's text. A span carries the tooltip, as with Ant Design's own
    // icons: the tooltip measures its trigger's box, which an svg element does
    // not offer everywhere.
    <Tooltip
      title={label}
      trigger={["hover", "focus"]}
      classNames={{ root: "custom-tooltip" }}
    >
      <span
        className={className ? `tooltip-icon ${className}` : "tooltip-icon"}
        style={style}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the tooltip opens on focus, so keyboard users reach the hint it holds
        tabIndex={0}
        role="img"
        aria-label={label}
      >
        <InfoIcon />
      </span>
    </Tooltip>
  );
};

export default ToolTipIcon;
