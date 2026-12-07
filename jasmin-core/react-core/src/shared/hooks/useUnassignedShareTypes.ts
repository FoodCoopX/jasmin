import { useMemo } from "react";
import { useCommissioningShareTypesList } from "@shared/api/generated/commissioning/commissioning";
import type { ShareType } from "@shared/api/generated/models";
import { getDateRangeStatus } from "@shared/utils";
import { useCapability } from "./configuration/useCapability";

/**
 * The share types a host application synced in that still wait for the office
 * to pick their share option, ended ones left out. Always empty where the
 * office adds the share types itself: those get their option on creation.
 */
export function useUnassignedShareTypes(): ShareType[] {
  const syncedShareTypes = !useCapability("share_types");
  const { data } = useCommissioningShareTypesList(undefined, {
    query: { enabled: syncedShareTypes },
  });
  return useMemo(
    () =>
      syncedShareTypes
        ? (data ?? []).filter(
            (shareType) =>
              shareType.share_option == null &&
              getDateRangeStatus(shareType.valid_from, shareType.valid_until) !==
                "inactive",
          )
        : [],
    [data, syncedShareTypes],
  );
}
