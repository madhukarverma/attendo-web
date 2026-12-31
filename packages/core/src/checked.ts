// What the check of a form gives back (TT-F-001, CAL-F-002).

export interface FieldError<Fields, Problem extends string> {
  path: keyof Fields & string;
  problem: Problem;
}

/** The fields as they are saved, or what's wrong with them, in the form's order. */
export type Checked<Fields, Problem extends string> =
  { ok: true; fields: Fields } | { ok: false; errors: FieldError<Fields, Problem>[] };
