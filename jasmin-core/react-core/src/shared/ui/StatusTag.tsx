import { Tag } from "antd";
import type { TagProps } from "antd";
import type { ReactNode } from "react";
import {
  CancelledIcon,
  FailedIcon,
  PendingIcon,
  SuccessIcon,
  WarningIcon,
} from "@shared/icons";

/** What a state means, not how it looks:
 *  - `success` — confirmed, active, ready, done, sent;
 *  - `pending` — waiting for someone or for its date;
 *  - `warning` — needs attention: incomplete, unpaid, unsaved, ending;
 *  - `failed` — rejected, failed, missing, not sent;
 *  - `cancelled` — cancelled or revoked;
 *  - `neutral` — a state that asks for nothing: a draft, inactive, past. */
export type StatusTagState =
  | "success"
  | "pending"
  | "warning"
  | "failed"
  | "cancelled"
  | "neutral";

const LOOKS: Record<StatusTagState, { color: string; icon?: ReactNode }> = {
  success: { color: "success", icon: <SuccessIcon /> },
  pending: { color: "processing", icon: <PendingIcon /> },
  warning: { color: "warning", icon: <WarningIcon /> },
  failed: { color: "error", icon: <FailedIcon /> },
  cancelled: { color: "default", icon: <CancelledIcon /> },
  neutral: { color: "default" },
};

interface StatusTagProps extends Omit<TagProps, "color" | "icon"> {
  state: StatusTagState;
  /** The state in words: the tag never relies on its colour alone. */
  children: ReactNode;
}

/** A record's state as a tag: one state, one colour and one icon across the
 *  app. A tag that tells kinds apart (a consent's kind, a stock entry's type)
 *  is not a state and keeps its own colour. */
const StatusTag = ({ state, children, ...tagProps }: StatusTagProps) => {
  // A state looked up from a server value the tab doesn't know yet (a status
  // the backend added since this release) comes in undefined: neutral then.
  const { color, icon } = LOOKS[state] ?? LOOKS.neutral;
  return (
    <Tag {...tagProps} color={color} icon={icon}>
      {children}
    </Tag>
  );
};

export default StatusTag;
