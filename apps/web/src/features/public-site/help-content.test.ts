import { describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '../../lib/errors';
import { helpContent, helpQuestions } from './help-content';

// PUB-F-002: the help page has at least 12 questions, grouped by topic, each with an anchor of its
// own, and lists every error code in use with its message (spec 17).

vi.mock('next-intl/server', () => import('../../test/intl'));

describe('PUB-F-002 help content', () => {
  it('PUB-F-002 has at least 12 questions in topics, each with an answer and a unique anchor', async () => {
    const content = await helpContent();
    const questions = helpQuestions(content);
    expect(questions.length).toBeGreaterThanOrEqual(12);
    expect(content.topics.map((topic) => topic.title)).toEqual([
      'Getting started',
      'Attendance',
      'Timetable and calendar',
      'Class groups',
      'Offline, install and notifications',
      'Your data and privacy',
    ]);
    const ids = [...content.topics.map((topic) => topic.id), ...questions.map((q) => q.id)];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^help-[a-z]+(-[a-z]+)*$/u);
    expect(questions[1]?.id).toBe('help-start-sign-up');
    for (const { question, answer } of questions) {
      expect(question).toMatch(/\?$/u);
      expect(answer.length).toBeGreaterThan(40);
      // 0.4 rule 7: no em dashes in what a visitor reads.
      expect(`${question} ${answer}`).not.toContain('—');
    }
  });

  it('PUB-F-002 lists every error code in use with its message, placeholders filled', async () => {
    const { errors } = await helpContent();
    expect(errors.map((entry) => entry.code)).toEqual(ERROR_CODES);
    expect(errors.find((entry) => entry.code === 'AUTH-101')?.message).toBe(
      'Email or password is wrong.',
    );
    expect(errors.find((entry) => entry.code === 'AUTH-109')?.message).toBe(
      'Your account is suspended until the date shown.',
    );
  });
});
