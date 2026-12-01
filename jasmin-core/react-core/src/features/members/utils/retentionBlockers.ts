import type { TFunction } from "i18next";

import type { RetentionBlocker } from "@shared/api/generated/models";

/** A retention obligation that still blocks an erasure, worded for the
 *  office: what is still open, and how many of it. */
export function retentionBlockerText(
  t: TFunction,
  blocker: RetentionBlocker,
): string {
  return t(`gdpr.blocker.${blocker.code}`, { count: blocker.count });
}
