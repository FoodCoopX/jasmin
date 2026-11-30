import dayjs from "dayjs";

/** A time-bound record's validity, as the API sends it (YYYY-MM-DD). */
export interface Validity {
  valid_from: string;
  valid_until?: string | null;
}

/** A validity whose bounds may be missing, as a picker's parent window. */
export type ValidityWindow = Partial<Record<keyof Validity, string | null>>;

/** Whether ``date`` lies outside ``window``: before its start or after its
 *  end. */
export function outsideWindow(
  date: dayjs.Dayjs | undefined,
  window?: ValidityWindow | null,
): boolean {
  if (!date || !window) return false;
  return Boolean(
    (window.valid_from && date.isBefore(dayjs(window.valid_from), "day")) ||
      (window.valid_until && date.isAfter(dayjs(window.valid_until), "day")),
  );
}

/** ``end`` cut back to the end of ``window``: a computed end never runs past a
 *  parent that ends sooner. */
export function endWithinWindow(
  end: dayjs.Dayjs | null,
  window?: ValidityWindow | null,
): dayjs.Dayjs | null {
  const windowEnd = window?.valid_until ? dayjs(window.valid_until) : null;
  return end && windowEnd && end.isAfter(windowEnd, "day") ? windowEnd : end;
}

/**
 * The last day of `start`…`end` (YYYY-MM-DD, both included) that `record`
 * runs on, or null when it runs on none of them. ISO dates compare as strings.
 */
export function lastDayInRange(
  record: Validity,
  start: string,
  end: string,
): string | null {
  if (record.valid_from > end) return null;
  if (record.valid_until && record.valid_until < start) return null;
  return record.valid_until && record.valid_until < end ? record.valid_until : end;
}
