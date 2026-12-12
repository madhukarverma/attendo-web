import { describe, expect, it } from 'vitest';
import { TERMS_VERSION } from '../../../lib/legal';
import { fakeDeps } from '../../../test/auth-fakes';
import { recordConsent } from './consent';

const valid = { displayName: ' Asha  Rao ', ageConfirmed: true, termsAccepted: true };

function rpcError(code: string) {
  return { data: null, error: { code, message: `fake ${code}` } };
}

describe('AUTH-F-002 /welcome for Google sign-ups', () => {
  it('PRV-P-002 records the name and the terms version, then goes to onboarding', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await recordConsent(valid, deps)).toEqual({ ok: true, redirectTo: '/onboarding' });
    expect(supabase.rpc).toHaveBeenCalledWith('record_consent', {
      p_display_name: 'Asha Rao',
      p_terms_version: TERMS_VERSION,
    });
  });

  it('AUTH-F-002 the 18+ confirmation and the terms are required', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await recordConsent({ ...valid, ageConfirmed: false }, deps)).toMatchObject({
      ok: false,
      fields: ['ageConfirmed'],
    });
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('consent given already (55000) moves on; signed out (42501) goes to sign-in', async () => {
    const { deps, supabase } = fakeDeps();
    supabase.rpc.mockResolvedValue(rpcError('55000'));
    expect(await recordConsent(valid, deps)).toEqual({ ok: true, redirectTo: '/onboarding' });
    supabase.rpc.mockResolvedValue(rpcError('42501'));
    expect(await recordConsent(valid, deps)).toEqual({ ok: true, redirectTo: '/sign-in' });
  });

  it('SEC-S-004 a name the database refuses marks the field; other errors are SYS-500', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.rpc.mockResolvedValue(rpcError('22023'));
    expect(await recordConsent(valid, deps)).toEqual({
      ok: false,
      code: 'SYS-900',
      fields: ['displayName'],
    });
    supabase.rpc.mockResolvedValue(rpcError('XX000'));
    expect(await recordConsent(valid, deps)).toEqual({ ok: false, code: 'SYS-500' });
    expect(reports).toEqual(['SYS-500']);
  });
});
