import { useId } from "react";
import { useTranslation } from "react-i18next";
import { StatusTag, ToolTipIcon } from "@shared/ui";
import type { StatusTagState } from "@shared/ui";

interface EmailStatusTagProps {
  /** An ``EmailLog`` status, e.g. ``sent`` or ``suppressed``. */
  status: string;
}

const EMAIL_TAG_STATE: Record<string, StatusTagState> = {
  pending: "pending",
  sent: "success",
  failed: "failed",
  // Held back by the tenant's hourly limit: someone has to send it again.
  rate_limited: "warning",
  // Deliberately not sent (onboarding mode): nothing went wrong, nothing to do.
  suppressed: "neutral",
};

// Held back on purpose — in onboarding mode, or past the tenant's hourly limit.
const HINTED_STATUSES = new Set(["suppressed", "rate_limited"]);

/**
 * An email log status as a tag with a short label, the same in the office's
 * email log and in a member's emails. An email held back on purpose —
 * suppressed in onboarding mode, or past the tenant's hourly limit — also says
 * why it was not sent: in an info icon beside the tag, and as the tag's
 * accessible description.
 */
export default function EmailStatusTag({ status }: EmailStatusTagProps) {
  const { t } = useTranslation();
  const label = t(`email_matrix.status.${status}`);
  const state = EMAIL_TAG_STATE[status] ?? "neutral";
  const hintId = useId();

  if (!HINTED_STATUSES.has(status)) {
    return (
      <StatusTag state={state} className="email-status-tag">
        {label}
      </StatusTag>
    );
  }

  const hint = t(`email_matrix.status_hint.${status}`);
  return (
    <span>
      <StatusTag
        state={state}
        className="email-status-tag"
        aria-describedby={hintId}
      >
        {label}
      </StatusTag>
      <span id={hintId} className="sr-only">
        {hint}
      </span>
      <ToolTipIcon title={hint} />
    </span>
  );
}
