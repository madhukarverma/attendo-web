// Spec 4.3: `next` after sign-in must be a relative path that starts with a single `/`,
// otherwise it's ignored, so a link can never send someone to another site (no open redirects).

const BASE = 'https://attendo.invalid';

/** Backslashes and control characters: browsers turn `/\evil` into `//evil`. */
function hasUnsafeCharacter(value: string): boolean {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '\\' || code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** Returns a safe same-site path (path, query and hash), or null to fall back to the default. */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2048) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (hasUnsafeCharacter(value)) return null;

  // Encoded slashes and backslashes (`/%2F%2Fevil`, `/%5Cevil`) become the same trick once a
  // server or browser decodes them.
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (decoded.startsWith('//') || hasUnsafeCharacter(decoded)) return null;

  const url = new URL(value, BASE);
  if (url.origin !== BASE) return null;
  // Dot segments (`/.//evil`, `/app/..//evil`, `/%2e//evil`) normalise into `//evil`.
  if (url.pathname.startsWith('//') || hasUnsafeCharacter(url.pathname)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
