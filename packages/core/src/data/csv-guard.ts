// SEC-S-016 (DATA-F-001): CSV cells that a spreadsheet would run as a formula are prefixed with
// "'" on export. The import removes exactly that prefix again, so export then import gives back
// the same text (journey 12).

/** A spreadsheet treats a cell starting with one of these as a formula or a control sequence. */
const TRIGGER = /^[=+\-@\t\r]/;

/** A value that already starts with quotes before a trigger gets one more quote on export. */
const QUOTED_TRIGGER = /^'+[=+\-@\t\r]/;

export function guardCsvCell(value: string): string {
  return TRIGGER.test(value) || QUOTED_TRIGGER.test(value) ? `'${value}` : value;
}

/** Reverses guardCsvCell. Other values, including ones that start with "'", pass unchanged. */
export function unguardCsvCell(value: string): string {
  return QUOTED_TRIGGER.test(value) ? value.slice(1) : value;
}
