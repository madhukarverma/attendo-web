import { describe, expect, it } from 'vitest';
import { checkCronSecret, MIN_SECRET_BYTES } from './guard';

const secret = 'c'.repeat(MIN_SECRET_BYTES + 12);

describe('SEC-S-005 cron secret guard', () => {
  it('SEC-S-005 refuses a missing header', () => {
    expect(checkCronSecret(null, secret)).toBe('unauthorized');
  });

  it('SEC-S-005 refuses a header shorter than 32 bytes', () => {
    expect(checkCronSecret(secret.slice(0, MIN_SECRET_BYTES - 1), secret)).toBe('unauthorized');
  });

  it('SEC-S-005 refuses a wrong secret of the right length, and one that only shares a prefix', () => {
    expect(checkCronSecret('d'.repeat(secret.length), secret)).toBe('unauthorized');
    expect(checkCronSecret(`${secret}x`, secret)).toBe('unauthorized');
  });

  it('SEC-S-005 accepts the right secret', () => {
    expect(checkCronSecret(secret, secret)).toBe('ok');
  });

  it('SEC-S-005 fails closed when no secret is configured', () => {
    expect(checkCronSecret(secret, undefined)).toBe('misconfigured');
  });

  it('SEC-S-005 fails closed when the configured secret is shorter than 32 bytes', () => {
    const short = 's'.repeat(MIN_SECRET_BYTES - 1);
    expect(checkCronSecret(short, short)).toBe('misconfigured');
  });

  it('SEC-S-005 counts bytes, not characters', () => {
    // 16 two-byte characters are 32 bytes.
    const twoByte = 'é'.repeat(16);
    expect(checkCronSecret(twoByte, twoByte)).toBe('ok');
  });
});
