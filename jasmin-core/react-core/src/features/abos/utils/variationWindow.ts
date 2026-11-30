import dayjs from "dayjs";

/** A share type variation's validity, as ISO dates. */
export type VariationWindow = { valid_from?: string | null; valid_until?: string | null };

/** A computed term ``end`` cut back to the end of ``window``: a term ends with
 *  a variation that ends sooner. */
export function endWithinWindow(
  end: dayjs.Dayjs | null,
  window?: VariationWindow | null,
): dayjs.Dayjs | null {
  const windowEnd = window?.valid_until ? dayjs(window.valid_until) : null;
  return end && windowEnd && end.isAfter(windowEnd, "day") ? windowEnd : end;
}

/** Whether ``date`` lies outside ``window``: a subscription's dates stay
 *  within the variation it's for. */
export function outsideWindow(
  date: dayjs.Dayjs | undefined,
  window?: VariationWindow | null,
): boolean {
  if (!date || !window) return false;
  return Boolean(
    (window.valid_from && date.isBefore(dayjs(window.valid_from), "day")) ||
      (window.valid_until && date.isAfter(dayjs(window.valid_until), "day")),
  );
}
