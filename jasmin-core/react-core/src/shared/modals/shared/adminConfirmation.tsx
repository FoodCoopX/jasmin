import type { ReactNode } from "react";
import type { TFunction } from "i18next";
import { CancelledIcon, PendingIcon, SuccessIcon } from "@shared/icons";

export interface AdminConfirmableRecord {
  admin_confirmed?: boolean;
  // Nullable to match the canonical SubscriptionRecord/MemberRecord (the read
  // serializers emit `null`); only consumed via a truthy check.
  cancelled_at?: string | null;
  admin_confirmed_by_name?: string;
  admin_confirmed_at?: string | null;
  [key: string]: unknown;
}

export interface AdminConfirmationStatus {
  text: string;
  color: string;
  icon: ReactNode;
}

/**
 * Three-branch admin confirmation status used by abos and members:
 * confirmed → green, cancelled → red, otherwise pending → orange.
 */
export function getAdminConfirmationStatus(
  record: AdminConfirmableRecord | null | undefined,
  t: TFunction,
): AdminConfirmationStatus | null {
  if (!record) return null;
  if (record.admin_confirmed) {
    return {
      text: t("members.admin_confirmed"),
      color: "green",
      icon: <SuccessIcon />,
    };
  }
  if (record.cancelled_at) {
    return {
      text: t("members.cancelled"),
      color: "red",
      icon: <CancelledIcon />,
    };
  }
  return {
    text: t("members.admin_pending"),
    color: "orange",
    icon: <PendingIcon />,
  };
}
