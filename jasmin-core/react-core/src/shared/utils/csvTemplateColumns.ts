import type { ReactNode } from "react";

/**
 * A column of a CSV import template, and of the reference table an import
 * dialog shows for it. Kept loose so it takes the various column types around
 * the app (EditableColumnConfig and friends) without forcing a generic /
 * import cycle. The per-row `disabled` / `options` functions are never called
 * here, so their record argument is `never`: function parameters are
 * contravariant, and a function taking any record shape (TableRecord etc.) is
 * assignable to one taking `never`.
 */
export interface CsvTemplateColumn {
  dataIndex?: string | number;
  title?: ReactNode;
  hidden?: boolean;
  hideInModal?: boolean;
  disabled?: boolean | ((record: never) => boolean);
  // Read-only grid columns are display-only (masked aliases like
  // ``iban_masked``) or server-managed, so by default they must NOT become
  // import-template columns. Excluded from the template unless the column
  // opts back in via ``importable``.
  readOnly?: boolean;
  /**
   * Opts a `readOnly` / always-`disabled` column back INTO the template.
   * Some columns are locked in the grid only because editing a LIVE row
   * would falsify history, yet are legitimate inputs when ONBOARDING
   * existing records (``member_number`` carried over from the tenant's
   * previous system, ``entry_date`` for a historical admission date). The
   * backend's import serializer must accept the field for this to be
   * correct — the flag only changes what the template offers.
   */
  importable?: boolean;
  /** Whether the field is mandatory. Not used for the template itself (a
   * template is empty by definition) — `CsvColumnsTable` marks the column as
   * required in an import dialog's reference table. */
  required?: boolean;
  /** What the column means, in an import dialog's reference table
   * (`CsvColumnsTable`). */
  help?: ReactNode;
  inputType?: string;
  /** Select-input options. When present as a static array on a column
   * with ``inputType: "select"``, the template's type-hint row lists the
   * available values (e.g. ``KG|PCS|BUNCH``). Per-row option functions
   * (record → options) are kept in the type to stay compatible with
   * EditableColumnConfig, but fall back to "string" in the template. */
  options?:
    | Array<{ value: string | number | null; label?: unknown }>
    | ((record: never) => Array<{ value: string | number | null; label?: unknown }>);
}

/**
 * Whether a column goes into the template: a field the office fills in, and so
 * a row of an import dialog's reference table.
 */
export function isTemplateColumn(col: CsvTemplateColumn): boolean {
  return (
    typeof col.dataIndex === "string" &&
    col.hidden !== true &&
    col.hideInModal !== true &&
    // `importable` overrides the two lock flags below: the column is locked in
    // the grid but IS a valid input when onboarding existing records (see the
    // field's doc comment).
    (col.importable === true ||
      // Read-only display columns (masked aliases / server-managed fields) are
      // not importable serializer inputs.
      (col.readOnly !== true &&
        // A function `disabled` means per-row — keep it (the new-row case is
        // editable). Only literal `true` means "always read-only".
        col.disabled !== true))
  );
}
