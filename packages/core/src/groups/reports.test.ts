import { describe, expect, it } from 'vitest';
import {
  isSuspended,
  moderationActionSchema,
  reportInputSchema,
  REPORTS_PER_DAY,
  suspendedUntil,
  SUSPENSION_DAYS,
} from './reports';

const ID = '0190c3a2-7b1e-7c3d-8e4f-5a6b7c8d9e05';

describe('reports', () => {
  it('GRP-F-030 a member reports an announcement with one of the 6.3 reasons', () => {
    for (const reason of ['spam', 'abuse', 'wrong_info', 'other']) {
      expect(
        reportInputSchema.safeParse({ targetType: 'announcement', targetId: ID, reason }).success,
      ).toBe(true);
    }
    expect(
      reportInputSchema.safeParse({ targetType: 'announcement', targetId: ID, reason: 'boring' })
        .success,
    ).toBe(false);
  });

  it('6.3 reports target announcements, profiles or groups only', () => {
    expect(
      reportInputSchema.safeParse({ targetType: 'group', targetId: ID, reason: 'spam' }).success,
    ).toBe(true);
    expect(
      reportInputSchema.safeParse({ targetType: 'profile', targetId: ID, reason: 'abuse' }).success,
    ).toBe(true);
    expect(
      reportInputSchema.safeParse({ targetType: 'mark', targetId: ID, reason: 'spam' }).success,
    ).toBe(false);
  });

  it('6.3 details are optional, trimmed and at most 500 characters', () => {
    expect(
      reportInputSchema.parse({
        targetType: 'group',
        targetId: ID,
        reason: 'other',
        details: ' Fake group ',
      }).details,
    ).toBe('Fake group');
    expect(
      reportInputSchema.parse({ targetType: 'group', targetId: ID, reason: 'spam' }).details,
    ).toBeUndefined();
    expect(
      reportInputSchema.parse({ targetType: 'group', targetId: ID, reason: 'other', details: '  ' })
        .details,
    ).toBeNull();
    expect(
      reportInputSchema.safeParse({
        targetType: 'group',
        targetId: ID,
        reason: 'other',
        details: 'x'.repeat(501),
      }).success,
    ).toBe(false);
    expect(
      reportInputSchema.safeParse({
        targetType: 'group',
        targetId: ID,
        reason: 'other',
        reporterId: ID,
      }).success,
    ).toBe(false);
  });

  it('SEC-S-018 reports are limited to 20 a day', () => {
    expect(REPORTS_PER_DAY).toBe(20);
  });
});

describe('moderator actions', () => {
  it('CON-F-002 hiding an announcement needs a reason', () => {
    expect(
      moderationActionSchema.safeParse({
        action: 'hide_announcement',
        reportId: ID,
        reason: 'Spam link',
      }).success,
    ).toBe(true);
    expect(
      moderationActionSchema.safeParse({ action: 'hide_announcement', reportId: ID, reason: ' ' })
        .success,
    ).toBe(false);
    expect(
      moderationActionSchema.safeParse({ action: 'hide_announcement', reportId: ID }).success,
    ).toBe(false);
    expect(
      moderationActionSchema.safeParse({
        action: 'hide_announcement',
        reportId: ID,
        reason: 'x'.repeat(201),
      }).success,
    ).toBe(false);
  });

  it('CON-F-002 dismissing needs only the report', () => {
    expect(moderationActionSchema.safeParse({ action: 'dismiss', reportId: ID }).success).toBe(
      true,
    );
    expect(
      moderationActionSchema.safeParse({ action: 'dismiss', reportId: ID, reason: 'x' }).success,
    ).toBe(false);
  });

  it('CON-F-002 suspension is 1, 7 or 30 days, with a reason', () => {
    expect(SUSPENSION_DAYS).toEqual([1, 7, 30]);
    for (const days of [1, 7, 30]) {
      expect(
        moderationActionSchema.safeParse({
          action: 'suspend_user',
          userId: ID,
          days,
          reason: 'Abuse',
        }).success,
      ).toBe(true);
    }
    for (const days of [0, 2, 31, '7']) {
      expect(
        moderationActionSchema.safeParse({
          action: 'suspend_user',
          userId: ID,
          days,
          reason: 'Abuse',
        }).success,
      ).toBe(false);
    }
    expect(
      moderationActionSchema.safeParse({ action: 'suspend_user', userId: ID, days: 7 }).success,
    ).toBe(false);
  });

  it('CON-F-004 unsuspending needs a reason', () => {
    expect(
      moderationActionSchema.safeParse({
        action: 'unsuspend_user',
        userId: ID,
        reason: 'Appeal accepted',
      }).success,
    ).toBe(true);
    expect(moderationActionSchema.safeParse({ action: 'unsuspend_user', userId: ID }).success).toBe(
      false,
    );
  });

  it('AUTH-109 a suspension lasts until its end time', () => {
    const now = new Date('2026-09-15T03:30:00Z');
    const until = suspendedUntil(now, 7);
    expect(until.toISOString()).toBe('2026-09-22T03:30:00.000Z');
    expect(isSuspended(until.toISOString(), now)).toBe(true);
    expect(isSuspended(until.toISOString(), new Date('2026-09-22T03:30:00Z'))).toBe(false);
    expect(isSuspended(null, now)).toBe(false);
  });
});
