import { useState, type ReactNode, type SyntheticEvent } from "react";

import { OpenRecordIcon } from "@shared/icons";
import IconActionButton from "./IconActionButton";

export interface OpenRecordButtonProps {
  /** Tooltip and accessible name, e.g. "Edit supplier". */
  label: string;
  /** The record's edit dialog, mounted only while it is open. */
  renderDialog: (close: () => void) => ReactNode;
}

const keepFromRow = (event: SyntheticEvent) => event.stopPropagation();

/**
 * The small arrow after a cell's value that opens the edit dialog of the
 * record the cell points at, on the page itself. React passes a dialog's
 * events up through the cell it was opened from, so clicks and keys inside
 * it are kept from the row, which would otherwise start editing.
 */
export default function OpenRecordButton({
  label,
  renderDialog,
}: OpenRecordButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- only stops events from the button and the dialog reaching the row; it handles nothing itself
    <span className="open-record" onClick={keepFromRow} onKeyDown={keepFromRow}>
      <IconActionButton
        icon={<OpenRecordIcon />}
        label={label}
        onClick={() => setOpen(true)}
      />
      {open && renderDialog(() => setOpen(false))}
    </span>
  );
}
