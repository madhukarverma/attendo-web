// ONB-F-001 and ONB-F-002: which choices onboarding lists, and when one is preselected.
// No institution or programme is named here (ACAD-F-001): a college that isn't ready yet stays
// `hidden` in the data, so only active ones are listed.
import type { InstitutionRecord } from '../academics/types.ts';

/** Active institutions only, sorted by name. Hidden ones never show. */
export function selectableInstitutions<T extends Pick<InstitutionRecord, 'name' | 'status'>>(
  list: readonly T[],
): T[] {
  return list
    .filter((institution) => institution.status === 'active')
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

/** The id to preselect: set only when there is exactly one option (NIT Trichy, then MCA). */
export function soleOptionId(options: readonly { id: string }[]): string | null {
  const [only, ...others] = options;
  return only !== undefined && others.length === 0 ? only.id : null;
}
