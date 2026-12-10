import { describe, expect, test } from 'vitest';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_ERRORS,
  FEEDBACK_LIMITS,
  deviceSummary,
  feedbackInputSchema,
  feedbackReference,
  parseErrorCodeParam,
  toFeedbackRow,
  type FeedbackFormValues,
} from './form';

const V4 = '6f9619ff-8b86-4d11-b42d-00c04fc964ff';
const V7 = '0190f3a0-0000-7000-8000-000000000001';

function form(overrides: Partial<FeedbackFormValues> = {}): FeedbackFormValues {
  return {
    id: V4,
    rating: null,
    category: 'idea',
    message: 'Please add a dark calendar view.',
    contact: '',
    includeDeviceDetails: true,
    ...overrides,
  };
}

function issues(values: unknown): string[] {
  const result = feedbackInputSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('FDB-F-001 the feedback form', () => {
  test('FDB-F-001 categories: Problem (stored as bug), Idea, Praise, Other', () => {
    expect(FEEDBACK_CATEGORIES).toEqual(['bug', 'idea', 'praise', 'other']);
  });

  test('FDB-F-001 limits: 10 to 2,000 characters, contact up to 100', () => {
    expect(FEEDBACK_LIMITS).toMatchObject({
      messageMinChars: 10,
      messageMaxChars: 2000,
      contactMaxChars: 100,
      deviceMaxChars: 200,
    });
  });

  test('FDB-F-001 a message of 10 characters with no rating is enough', () => {
    expect(feedbackInputSchema.parse(form({ message: '  0123456789  ' }))).toMatchObject({
      message: '0123456789',
      rating: null,
      contact: null,
    });
  });

  test('FDB-901 no rating and a message under 10 characters is refused', () => {
    expect(issues(form({ message: '012345678' }))).toEqual([FEEDBACK_ERRORS.ratingOrMessage]);
    expect(issues(form({ message: '      short       ' }))).toEqual(['FDB-901']);
  });

  test('FDB-F-001 a rating alone is enough, with an empty message', () => {
    expect(feedbackInputSchema.parse(form({ rating: 5, message: '' }))).toMatchObject({
      rating: 5,
      message: '',
    });
  });

  test('FDB-F-001 ratings are whole stars from 1 to 5', () => {
    for (const rating of [0, 6, 2.5]) {
      expect(issues(form({ rating }))).not.toEqual([]);
    }
  });

  test('FDB-F-001 2,000 characters fit, counted as Postgres counts them', () => {
    expect(issues(form({ message: 'अ'.repeat(2000) }))).toEqual([]);
    expect(issues(form({ message: '😀'.repeat(2000) }))).toEqual([]);
    expect(issues(form({ message: 'a'.repeat(2001) }))).toHaveLength(1);
  });

  test('FDB-F-001 the optional email is trimmed, and checked when given', () => {
    expect(feedbackInputSchema.parse(form({ contact: ' me@example.com ' })).contact).toBe(
      'me@example.com',
    );
    expect(issues(form({ contact: 'not an email' }))).toHaveLength(1);
    expect(issues(form({ contact: `${'a'.repeat(95)}@x.com` }))).toHaveLength(1);
  });

  test('FDB-F-001 an unknown category is refused', () => {
    expect(issues({ ...form(), category: 'complaint' })).toHaveLength(1);
  });

  test('SEC-S-007 unknown keys are refused', () => {
    expect(issues({ ...form(), user_id: V7 })).toHaveLength(1);
  });

  test('20.6 the ID is made on the device and must be a random v4 UUID', () => {
    expect(issues(form({ id: V7 }))).toHaveLength(1);
    expect(issues(form({ id: 'abc' }))).toHaveLength(1);
  });
});

describe('FDB-F-001 the stored row', () => {
  const device = { appVersion: '0.8.0', browser: 'Chrome 131', os: 'Android 15' };

  test('FDB-F-001 device details are kept as names only', () => {
    const input = feedbackInputSchema.parse(form({ rating: 4, category: 'bug' }));
    expect(toFeedbackRow(input, device)).toEqual({
      id: V4,
      rating: 4,
      category: 'bug',
      message: 'Please add a dark calendar view.',
      contact: null,
      app_version: '0.8.0',
      user_agent: 'Chrome 131; Android 15',
    });
  });

  test('FDB-F-001 without device details, and no rating stored as 0', () => {
    const input = feedbackInputSchema.parse(form({ includeDeviceDetails: false }));
    expect(toFeedbackRow(input, null)).toMatchObject({
      rating: 0,
      app_version: null,
      user_agent: null,
    });
  });

  test('FDB-F-001 unknown parts are written as other, and the summary fits the column', () => {
    expect(deviceSummary({ appVersion: '0.8.0', browser: null, os: null })).toBe('other; other');
    const long = deviceSummary({ appVersion: '0.8.0', browser: 'x'.repeat(300), os: 'Linux' });
    expect(Array.from(long)).toHaveLength(200);
  });
});

describe('FDB-F-003 the reference', () => {
  test('FDB-F-003 the first 8 characters of the ID, upper case', () => {
    expect(feedbackReference(V4)).toBe('6F9619FF');
  });

  test('FDB-F-003 only a UUID has a reference', () => {
    expect(() => feedbackReference('6f9619ff')).toThrow(RangeError);
  });
});

describe('FDB-F-002 limits', () => {
  test('FDB-F-002 1 a minute and 10 a day; the codes shown when over', () => {
    expect(FEEDBACK_LIMITS.perMinute).toBe(1);
    expect(FEEDBACK_LIMITS.perDay).toBe(10);
    expect(FEEDBACK_ERRORS).toEqual({
      ratingOrMessage: 'FDB-901',
      tooSoon: 'FDB-902',
      tooMany: 'SYS-429',
    });
  });
});

describe('FDB-F-001 "Report this problem" from an error screen', () => {
  test.each(['SYS-900', 'AUTH-101', 'SYNC-204', 'TT-401', 'DATA-851'])(
    'FDB-F-001 %s is kept',
    (code) => {
      expect(parseErrorCodeParam(code)).toBe(code);
    },
  );

  test.each([null, undefined, '', 'sys-900', 'SYS900', 'SYS-9000', '<b>SYS-900</b>', 'SYSTEM-900'])(
    'FDB-F-001 %j is ignored',
    (value) => {
      expect(parseErrorCodeParam(value)).toBeNull();
    },
  );
});
