import { describe, expect, test } from 'vitest';
import { timestampMicros } from './timestamps';

describe('4.4.5 and 4.4.6 client_updated_at to the microsecond', () => {
  test('reads the device form and the server form of the same instant alike', () => {
    expect(timestampMicros('2026-12-12T05:00:00.123Z')).toBe(
      timestampMicros('2026-12-12T05:00:00.123000+00:00'),
    );
    expect(timestampMicros('2026-12-12T10:30:00+05:30')).toBe(
      timestampMicros('2026-12-12T05:00:00Z'),
    );
  });

  test('keeps the digits past the millisecond that Date.parse drops', () => {
    const earlier = timestampMicros('2026-12-12T05:00:00.123456+00:00');
    const later = timestampMicros('2026-12-12T05:00:00.123457+00:00');
    expect(earlier).not.toBeNull();
    expect(later).toBe((earlier ?? 0) + 1);
    expect(timestampMicros('2026-12-12T05:00:00.1234567Z')).toBe(earlier);
  });

  test('is null for a value that is not an ISO timestamp with an offset', () => {
    expect(timestampMicros('2026-12-12T05:00:00')).toBeNull();
    expect(timestampMicros('yesterday')).toBeNull();
    expect(timestampMicros('2026-13-45T05:00:00Z')).toBeNull();
  });
});
