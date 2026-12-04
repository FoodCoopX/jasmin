import { useCallback, useMemo } from "react";
import { useCommissioningCratesList } from "@shared/api/generated/commissioning/commissioning";
import { useTenant } from "@hooks/configuration/useTenant";
import { organicControlNumberOf } from "@shared/utils/organicControlNumber";
import {
  addressLines,
  type StationDeliveryNoteDetails,
} from "@features/commissioning/utils/stationDeliveryNote";
import { useShareTypeVariations } from "./useShareTypeVariations";

/**
 * What the delivery notes in front of the pickup lists print besides the
 * lists' own data, for the week of `activeAtDate`: the farm as the sender and
 * the crate of each share size running that week. `undefined`, and nothing
 * loaded, while the farm prints its lists without notes.
 *
 * `withDeliveryNote` holds a download's pages back (`null`) until the notes
 * are known, so no PDF goes out without them or with them half loaded.
 */
export function useStationDeliveryNote(activeAtDate: string): {
  deliveryNote: StationDeliveryNoteDetails | undefined;
  withDeliveryNote: <Pages>(pages: Pages | null) => Pages | null;
} {
  const { tenant, tenantName, getSetting } = useTenant();
  const enabled = getSetting("pickup_lists_include_delivery_note", true) as boolean;
  const {
    shareTypeVariations,
    loading: variationsLoading,
    error: variationsError,
  } = useShareTypeVariations(enabled ? { active_at_date: activeAtDate } : null);
  // Inactive crates too: a size may still be packed in one.
  const {
    data: crates,
    isLoading: cratesLoading,
    isError: cratesFailed,
  } = useCommissioningCratesList({}, { query: { enabled } });

  const deliveryNote = useMemo(() => {
    if (!enabled) return undefined;
    const crateNames = new Map(
      (crates ?? []).map((crate) => [crate.id, crate.short_name || crate.name]),
    );
    const crateNameOfVariation: Record<string, string> = {};
    for (const variation of shareTypeVariations) {
      const name = variation.used_crate && crateNames.get(variation.used_crate);
      if (name) crateNameOfVariation[variation.id] = name;
    }
    return {
      sender: addressLines(
        tenantName,
        tenant?.address as string | undefined,
        tenant?.zip_code as string | undefined,
        tenant?.city as string | undefined,
      ),
      organicControlNumber: organicControlNumberOf(tenant, getSetting),
      crateNameOfVariation,
    };
  }, [enabled, crates, shareTypeVariations, tenant, tenantName, getSetting]);

  // A note whose crates failed to load would ask the station to sign for
  // boxes without them, so a failure holds the downloads back as well.
  const unknown =
    enabled &&
    (variationsLoading || cratesLoading || Boolean(variationsError) || cratesFailed);
  const withDeliveryNote = useCallback(
    <Pages,>(pages: Pages | null) => (unknown ? null : pages),
    [unknown],
  );

  return { deliveryNote, withDeliveryNote };
}
