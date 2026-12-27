// The address a sign-up used, kept in this tab's sessionStorage so /verify-email can offer
// "Resend email", and /sign-in and /forgot-password their forms (AUTH-110), without asking for it
// again, and without putting it in the address bar, where it would reach logs (0.4 rule 10).
// Storage can be off (private modes): then the field is empty.
// A sign-in forgets it, so it doesn't stay in the tab once it has served its purpose.

const KEY = 'attendo.verifyEmail';

export function rememberEmail(email: string): void {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Nothing to do: the student types the address on /verify-email instead.
  }
}

export function forgetEmail(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Storage is off, so nothing was kept.
  }
}

export function rememberedEmail(): string {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}
