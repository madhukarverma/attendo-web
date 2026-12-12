'use server';
// The auth server actions (AUTH-F-009). Each builds its dependencies per request and hands the
// work to a function that tests call with fakes. Next.js checks a server action's Origin
// against the host before running it (SEC-S-010). On success with a destination the action
// redirects; otherwise the form gets the result.
import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { recordConsent } from './consent';
import { authDeps } from './deps';
import { forgotPassword, resetPassword } from './password';
import type { AuthResult } from './result';
import { signIn } from './sign-in';
import { signOut, signOutEverywhere } from './sign-out';
import { signUp } from './sign-up';
import { resendVerification } from './verification';

function finish(result: AuthResult): AuthResult {
  // Only safe same-site paths reach here (safeNextPath or fixed paths), so the cast is sound.
  if (result.ok && result.redirectTo) redirect(result.redirectTo as Route);
  return result;
}

export async function signUpAction(input: unknown): Promise<AuthResult> {
  return finish(await signUp(input, await authDeps()));
}

export async function signInAction(input: unknown): Promise<AuthResult> {
  return finish(await signIn(input, await authDeps()));
}

export async function forgotPasswordAction(input: unknown): Promise<AuthResult> {
  return finish(await forgotPassword(input, await authDeps()));
}

export async function resetPasswordAction(input: unknown): Promise<AuthResult> {
  return finish(await resetPassword(input, await authDeps()));
}

export async function resendVerificationAction(input: unknown): Promise<AuthResult> {
  return finish(await resendVerification(input, await authDeps()));
}

export async function recordConsentAction(input: unknown): Promise<AuthResult> {
  return finish(await recordConsent(input, await authDeps()));
}

export async function signOutAction(): Promise<AuthResult> {
  return finish(await signOut(await authDeps()));
}

export async function signOutEverywhereAction(): Promise<AuthResult> {
  return finish(await signOutEverywhere(await authDeps()));
}
