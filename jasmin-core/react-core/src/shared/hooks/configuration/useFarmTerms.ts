import { useEffect } from "react";
import { applyFarmTerms } from "@shared/i18n";
import { termsFor } from "@shared/i18n/terms";
import { useTenant } from "./useTenant";

/**
 * Puts the farm's words for its stations, share types and sizes into the
 * texts. They come from its settings once signed in, and before that from the
 * anonymous tenant payload, which carries the two choices for the
 * registration wizard.
 */
export function useFarmTerms(): void {
  const { tenant, getSetting } = useTenant();
  const stationTerm = getSetting("station_term") ?? tenant?.station_term;
  const shareTerm = getSetting("share_term") ?? tenant?.share_term;

  useEffect(() => {
    applyFarmTerms(termsFor(stationTerm, shareTerm));
  }, [stationTerm, shareTerm]);
}
