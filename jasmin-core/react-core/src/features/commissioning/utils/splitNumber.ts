/** A number in the tenant's format, cut before its decimal mark: "16" and
 *  ",75"; a number without one is all ``whole``. The printed lists set the
 *  two parts in boxes of their own, so the marks of a column stand one under
 *  another. */
export interface SplitNumber {
  whole: string;
  fraction: string;
}

export function splitAtDecimalMark(
  text: string,
  decimalChar: string,
): SplitNumber {
  const mark = text.lastIndexOf(decimalChar);
  return mark < 0
    ? { whole: text, fraction: "" }
    : { whole: text.slice(0, mark), fraction: text.slice(mark) };
}
