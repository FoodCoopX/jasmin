import type { CSSProperties, ReactNode } from "react";
import { WarningIcon } from "@shared/icons";

interface PastWarningMessageProps {
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
  width?: string;
  [key: string]: unknown;
}

const PastWarningMessage = ({
  children,
  style = {},
  className = "",
  width,
  ...props
}: PastWarningMessageProps) => {
  return (
    <div
      className={`past-warning-message ${className}`}
      style={{
        ...(width && { width }),
        ...style,
      }}
      {...props}
    >
      <WarningIcon className="past-warning-message__icon" />
      <span>{children}</span>
    </div>
  );
};

export default PastWarningMessage;
