import { describe, expect, it } from 'vitest';
import { fakeDeps } from '../../../test/auth-fakes';
import { signOut, signOutEverywhere } from './sign-out';

describe('AUTH-F-006 sign out', () => {
  it('AUTH-F-006 signs out this device and goes to sign-in', async () => {
    const { deps, supabase } = fakeDeps();
    expect(await signOut(deps)).toEqual({ ok: true, redirectTo: '/sign-in' });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('AUTH-F-006 a failure is reported, and the device is signed out anyway', async () => {
    const { deps, supabase, reports } = fakeDeps();
    supabase.auth.signOut.mockResolvedValue({ error: { code: 'x', message: 'fake' } });
    expect(await signOut(deps)).toEqual({ ok: true, redirectTo: '/sign-in' });
    expect(reports).toEqual(['SYS-500']);
  });

  it('SEC-S-015 sign out everywhere revokes every session', async () => {
    const { deps, supabase, reports } = fakeDeps();
    expect(await signOutEverywhere(deps)).toEqual({ ok: true, redirectTo: '/sign-in' });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'global' });

    supabase.auth.signOut.mockResolvedValue({ error: { code: 'x', message: 'fake' } });
    expect(await signOutEverywhere(deps)).toEqual({ ok: false, code: 'SYS-500' });
    expect(reports).toEqual(['SYS-500']);
  });
});
