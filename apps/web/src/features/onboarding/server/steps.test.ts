import { describe, expect, it, vi } from 'vitest';
import { MCA, NITT, SEM1_TERM } from '../../../test/pack-fixtures';
import { chooseCollege, chooseSemester, finishOnboarding, type OnboardingDeps } from './steps';

// D4: steps 1 and 2 save through set_academic_context, the finish through complete_onboarding.
// The database checks the choices (SEC-S-004); the action maps its answers to section 17 codes.

function deps(error: { code?: string } | null = null) {
  const rpc = vi.fn(() => Promise.resolve({ data: null, error }));
  const report = vi.fn();
  return { deps: { supabase: { rpc }, report } as unknown as OnboardingDeps, rpc, report };
}

describe('8.2 the onboarding server steps', () => {
  it('ONB-F-001 saves the college alone', async () => {
    const { deps: d, rpc } = deps();
    expect(await chooseCollege({ institutionId: NITT }, d)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith('set_academic_context', { p_institution_id: NITT });
  });

  it('ONB-F-002 saves the programme and the term with the college', async () => {
    const { deps: d, rpc } = deps();
    const input = { institutionId: NITT, programmeId: MCA, termId: SEM1_TERM };
    expect(await chooseSemester(input, d)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith('set_academic_context', {
      p_institution_id: NITT,
      p_programme_id: MCA,
      p_term_id: SEM1_TERM,
    });
  });

  it('SEC-S-007 refuses anything but UUIDs before calling the database', async () => {
    const { deps: d, rpc } = deps();
    for (const input of [null, 'x', {}, { institutionId: 'nitt' }, { institutionId: 7 }]) {
      expect(await chooseCollege(input, d)).toEqual({ ok: false, code: 'SYS-900' });
    }
    expect(await chooseSemester({ institutionId: NITT, programmeId: MCA }, d)).toEqual({
      ok: false,
      code: 'SYS-900',
    });
    // Strict: an unknown key is refused too.
    expect(await chooseCollege({ institutionId: NITT, role: 'admin' }, d)).toEqual({
      ok: false,
      code: 'SYS-900',
    });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('8.2 a choice the database refuses is SYS-900; a lost session goes to sign-in', async () => {
    expect(await chooseCollege({ institutionId: NITT }, deps({ code: '22023' }).deps)).toEqual({
      ok: false,
      code: 'SYS-900',
    });
    expect(await chooseCollege({ institutionId: NITT }, deps({ code: '42501' }).deps)).toEqual({
      ok: true,
      redirectTo: '/sign-in?next=%2Fonboarding',
    });
  });

  it('ONB-F-006 from Settings, a lost session comes back to Settings after sign-in', async () => {
    const { deps: d } = deps({ code: '42501' });
    const settings = { ...d, signInPath: '/sign-in?next=%2Fapp%2Fsettings%2Facademics' };
    const input = { institutionId: NITT, programmeId: MCA, termId: SEM1_TERM };
    expect(await chooseSemester(input, settings)).toEqual({
      ok: true,
      redirectTo: '/sign-in?next=%2Fapp%2Fsettings%2Facademics',
    });
  });

  it('SEC-S-025 any other failure is reported and answered SYS-500', async () => {
    const failure = { code: 'XX000', message: 'boom' };
    const { deps: d, report } = deps(failure);
    expect(await finishOnboarding(d)).toEqual({ ok: false, code: 'SYS-500' });
    expect(report).toHaveBeenCalledWith(failure, 'SYS-500');
  });

  it('8.2 the finish opens Home with the one-time welcome card', async () => {
    const { deps: d, rpc } = deps();
    expect(await finishOnboarding(d)).toEqual({ ok: true, redirectTo: '/app?welcome=1' });
    expect(rpc).toHaveBeenCalledWith('complete_onboarding');
  });
});
