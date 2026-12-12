import { describe, expect, test } from 'vitest';
import { selectableInstitutions, soleOptionId } from './institutions';
import type { InstitutionRecord } from '../academics/types';

const nitt: InstitutionRecord = {
  id: 'inst-nitt',
  name: 'National Institute of Technology Tiruchirappalli',
  status: 'active',
};
const hidden: InstitutionRecord = { id: 'inst-test', name: 'Another College', status: 'hidden' };

describe('selectableInstitutions', () => {
  test('ONB-F-001 lists only active institutions', () => {
    expect(selectableInstitutions([hidden, nitt])).toEqual([nitt]);
  });

  test('ACAD-F-001 a hidden institution never appears, and a second active college is listed too', () => {
    const second: InstitutionRecord = { id: 'inst-b', name: 'Beta Institute', status: 'active' };
    expect(selectableInstitutions([nitt, hidden, second]).map((i) => i.id)).toEqual([
      'inst-b',
      'inst-nitt',
    ]);
  });

  test('ONB-F-001 leaves the input list unchanged', () => {
    const list = [nitt, hidden];
    selectableInstitutions(list);
    expect(list).toEqual([nitt, hidden]);
  });
});

describe('soleOptionId', () => {
  test('ONB-F-001 preselects the only institution', () => {
    expect(soleOptionId(selectableInstitutions([nitt, hidden]))).toBe('inst-nitt');
  });

  test('ONB-F-002 preselects the only programme', () => {
    expect(soleOptionId([{ id: 'prog-mca' }])).toBe('prog-mca');
  });

  test('ONB-F-002 preselects nothing when there are several options or none', () => {
    expect(soleOptionId([{ id: 'a' }, { id: 'b' }])).toBeNull();
    expect(soleOptionId([])).toBeNull();
  });
});
