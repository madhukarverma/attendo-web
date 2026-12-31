import type { DeviceCopy } from '../device-copy';

/** The words around a form in a sheet, and of its page: `sheetCopy` resolves them (4.7). */
export interface SheetCopy extends DeviceCopy {
  /** Names the button that closes the sheet. */
  close: string;
  /** The form's two buttons. */
  save: string;
  cancel: string;
}
