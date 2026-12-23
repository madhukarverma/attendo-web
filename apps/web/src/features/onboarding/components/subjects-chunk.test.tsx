// @vitest-environment jsdom
import { fixedClock } from '@attendo/core';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadOnboarding } from '../queries';
import { fakeSupabase, MCA, NITT, pack, SEM1_TERM, USER } from '../../../test/pack-fixtures';
import { onboardingCopy } from './copy-server';
import { OnboardingFlow } from './onboarding-flow';

// Step 3 loads as a chunk of its own (PERF-N-003). Here its request fails.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('../server/actions', () => ({}));
vi.mock('./subjects-step', () => {
  throw new Error('the network dropped');
});

afterEach(cleanup);

describe('8.2 step 3 without its chunk', () => {
  it('SYS-500 says so under the step, with the way to report it', async () => {
    const chosen = { institution_id: NITT, programme_id: MCA, current_term_id: SEM1_TERM };
    const data = await loadOnboarding(fakeSupabase(pack(chosen)), USER, fixedClock());
    render(<OnboardingFlow data={data} copy={await onboardingCopy()} />);
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-500)');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Your subjects');
    expect(screen.getByRole('link', { name: 'Report this problem' })).toBeTruthy();
  });
});
