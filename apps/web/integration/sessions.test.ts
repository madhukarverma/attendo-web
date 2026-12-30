import { setTimeout as wait } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { CONFIRM_MAIL, mailedLink, mailsTo, RESET_MAIL } from '../e2e/mailpit';
import {
  forgotPasswordAction,
  recordConsentAction,
  resendVerificationAction,
  resetPasswordAction,
  signOutAction,
  signOutEverywhereAction,
} from '../src/features/auth/server/actions';
import { TERMS_VERSION } from '../src/lib/legal';
import { Browser } from './browser';
import { asOwner } from './database';
import { newAccount, newStudent, onboardedStudent, signedIn, signIn, signUp } from './student';

// Accounts and sessions (8.1) with the real Supabase Auth: what its own answers, codes and mails
// make of the server actions, and which browsers a session ends on. The forms themselves are the
// journeys' (e2e/journey-sign-up.spec.ts).

const SIGN_IN_FOR_APP = '/sign-in?next=%2Fapp';

describe('AUTH-F-005 a session', () => {
  test('goes on after its hour, with a new token each time, also for two pages at once', async () => {
    const { browser } = await onboardedStudent('DSA');
    const first = browser.refreshToken();
    browser.anHourLater();
    // Both ask with the same token; the answers come in any order.
    expect(await Promise.all([browser.open('/app'), browser.open('/app/classes')])).toEqual([
      '/app',
      '/app/classes',
    ]);
    const second = browser.refreshToken();
    expect(second).not.toBe(first);

    browser.anHourLater();
    expect(await browser.open('/app')).toBe('/app');
    expect(browser.refreshToken()).not.toBe(second);
  });

  test('SEC-S-015 AUTH-F-006 ends on every browser with "Sign out everywhere"', async () => {
    const { browser, ...student } = await onboardedStudent('DSA');
    const other = await signedIn(student);
    expect(await other.open('/app')).toBe('/app');

    expect(await browser.send(signOutEverywhereAction)).toEqual({ ok: true });
    expect(browser.holdsSession()).toBe(false);
    other.anHourLater();
    expect(await other.open('/app')).toBe(SIGN_IN_FOR_APP);
    expect(other.holdsSession()).toBe(false);
  });

  test('AUTH-F-006 ends on one browser alone with "Sign out"', async () => {
    const { browser, ...student } = await onboardedStudent('DSA');
    const other = await signedIn(student);

    expect(await browser.send(signOutAction)).toEqual({ ok: true });
    expect(await browser.open('/app')).toBe(SIGN_IN_FOR_APP);
    other.anHourLater();
    expect(await other.open('/app')).toBe('/app');
  });
});

describe('AUTH-F-004 a new password', () => {
  const reset = (browser: Browser, password: string) =>
    browser.send(() => resetPasswordAction({ password }));

  test('SEC-S-014 SEC-S-015 comes by mail, ends every other session and the old password', async () => {
    const { browser: before, ...student } = await onboardedStudent('DSA');
    const phone = new Browser();
    expect(
      await phone.send(() => forgotPasswordAction({ email: student.email, turnstileToken: 'ok' })),
    ).toEqual({ ok: true });
    expect(await phone.follow(await mailedLink(student.email, RESET_MAIL))).toBe('/reset-password');

    const { password } = newAccount();
    expect(await reset(phone, password)).toBe('/app');
    phone.anHourLater();
    expect(await phone.open('/app')).toBe('/app');
    before.anHourLater();
    expect(await before.open('/app')).toBe(SIGN_IN_FOR_APP);

    const anew = new Browser();
    expect(await signIn(anew, student)).toMatchObject({ ok: false, code: 'AUTH-101' });
    expect(await signIn(anew, { ...student, password })).toBe('/app');
  });

  test('SEC-S-015 the same one again stands, and ends the other sessions too', async () => {
    const { browser, ...student } = await onboardedStudent('DSA');
    const other = await signedIn(student);
    expect(await reset(browser, student.password)).toBe('/app');
    other.anHourLater();
    expect(await other.open('/app')).toBe(SIGN_IN_FOR_APP);
  });

  test('SEC-S-014 AUTH-103 needs the session of a link', async () => {
    const { password } = newAccount();
    expect(await reset(new Browser(), password)).toMatchObject({ ok: false, code: 'AUTH-103' });
  });
});

describe('AUTH-F-003 an email to confirm', () => {
  test('AUTH-102 signing in before that sends a new link, which works', async () => {
    const student = newAccount();
    const browser = new Browser();
    expect(await signUp(browser, student)).toBe('/verify-email');
    await mailedLink(student.email, CONFIRM_MAIL);
    // The local stack sends an address one mail a second.
    await wait(1_100);
    expect(await signIn(browser, student)).toEqual({ ok: false, code: 'AUTH-102' });
    await expect.poll(() => mailsTo(student.email, CONFIRM_MAIL)).toHaveLength(2);
    expect(browser.holdsSession()).toBe(false);
    expect(await browser.follow(await mailedLink(student.email, CONFIRM_MAIL))).toBe('/onboarding');
  });

  test('AUTH-F-008 SEC-S-014 an address without an account hears the same, and gets no mail', async () => {
    const { email } = newAccount();
    const browser = new Browser();
    const ask = [
      () => forgotPasswordAction({ email, turnstileToken: 'ok' }),
      () => resendVerificationAction({ email }),
    ];
    for (const action of ask) expect(await browser.send(action)).toEqual({ ok: true });
    for (const subject of [CONFIRM_MAIL, RESET_MAIL]) {
      expect(await mailsTo(email, subject)).toEqual([]);
    }
  });
});

describe('an account that the app holds back', () => {
  const change = (email: string, set: string) =>
    asOwner(
      `update public.profiles set ${set} from auth.users
       where users.id = profiles.id and users.email = '${email}' returning profiles.id`,
    );

  test('AUTH-109 AUTH-F-008 a suspended one is told until when, and gets no session', async () => {
    const { browser: _, ...student } = await onboardedStudent('DSA');
    await change(student.email, "suspended_until = '2099-08-01T00:00:00Z'");
    const browser = new Browser();
    expect(await signIn(browser, student)).toEqual({
      ok: false,
      code: 'AUTH-109',
      until: '1 Aug 2099',
    });
    expect(browser.holdsSession()).toBe(false);
  });

  test('AUTH-F-002 PRV-P-002 one without consent, as Google makes them, gives it once', async () => {
    const { browser, ...student } = await newStudent();
    const unasked = 'age_confirmed_at = null, terms_version = null';
    await change(student.email, unasked);
    expect(await browser.open('/app')).toBe('/welcome');
    expect(await browser.open('/onboarding')).toBe('/welcome');

    const consent = (displayName: string) =>
      browser.send(() =>
        recordConsentAction({ displayName, ageConfirmed: true, termsAccepted: true }),
      );
    // Two presses, or two tabs: the first one counts, and both go on.
    expect(await consent('Asha Rao')).toBe('/onboarding');
    expect(await consent('Someone Else')).toBe('/onboarding');
    expect(await browser.open('/welcome')).toBe('/onboarding');
    const [profile] = await asOwner<{ display_name: string; terms_version: string }>(
      `select display_name, terms_version from public.profiles join auth.users using (id)
       where email = '${student.email}'`,
    );
    expect(profile).toEqual({ display_name: 'Asha Rao', terms_version: TERMS_VERSION });

    await browser.send(signOutAction);
    expect(await consent('Asha Rao')).toBe('/sign-in');
  });
});
