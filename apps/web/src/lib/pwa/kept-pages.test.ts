import { describe, expect, it } from 'vitest';
import {
  FIRST_PAGES,
  goesWithStudent,
  isMark,
  KEPT_PAGES,
  keptAddress,
  markOf,
  pagesCache,
} from './kept-pages';

// Stage 2 D3: which pages open without a connection. That none of their copies holds the student's
// name, email address or term is in e2e/offline.spec.ts.

const SUBJECT = '/app/classes/0194f3a2-7c1e-7d3b-9a4f-0000000000a1';

describe('4.8 the pages that are kept', () => {
  it('4.8 Home, Classes, one page for every subject, the timetable and the calendar come first', () => {
    expect(FIRST_PAGES).toEqual([
      '/app',
      '/app/classes',
      '/app/classes/any',
      '/app/timetable',
      '/app/calendar',
    ]);
    expect(FIRST_PAGES.map(keptAddress)).toEqual(FIRST_PAGES);
    expect(keptAddress(SUBJECT)).toBe('/app/classes/any');
  });

  it("4.8 the app's other tabs, Settings and Appearance are kept too, and nothing else", () => {
    const others = [
      '/app/focus',
      '/app/friends',
      '/app/groups',
      '/app/notifications',
      '/app/settings',
      '/app/settings/appearance',
      '/app/stats',
      '/app/tasks',
    ];
    expect([...KEPT_PAGES]).toHaveLength(FIRST_PAGES.length + others.length);
    expect([...KEPT_PAGES]).toEqual(expect.arrayContaining([...FIRST_PAGES, ...others]));
    // Each under its own address.
    expect(others.map(keptAddress)).toEqual(others);
  });

  it('4.4.9 a page that holds more of the student than their ID is never kept', () => {
    for (const path of [
      '/app/settings/account',
      '/app/settings/academics',
      '/app/groups/join',
      '/app/groups/0194f3a2-7c1e-7d3b-9a4f-0000000000a1',
      '/app/friends/0194f3a2-7c1e-7d3b-9a4f-0000000000a1',
    ]) {
      expect(keptAddress(path)).toBeNull();
    }
  });

  it('4.8 nothing else is: no page below a subject, none outside the app', () => {
    for (const path of [`${SUBJECT}/history`, '/app/classes/', '/', '/console', '/api/health']) {
      expect(keptAddress(path)).toBeNull();
    }
  });

  it('4.4.9 the copies and the mark of whose they are go together, and are told apart', () => {
    for (const name of [pagesCache('release-1'), markOf('student-1')]) {
      expect(goesWithStudent(name)).toBe(true);
    }
    expect(isMark(markOf('student-1'))).toBe(true);
    expect(isMark(pagesCache('student-1'))).toBe(false);
    // What Serwist keeps: the build's files.
    expect(goesWithStudent('serwist-precache-v2-https://a.test/')).toBe(false);
  });
});
