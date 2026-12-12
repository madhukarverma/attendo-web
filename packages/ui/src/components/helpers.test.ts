import { describe, expect, it } from 'vitest';
import { cx, dotStates, isCurrentPath, messageWithCode } from './helpers';

describe('9.6 component helpers', () => {
  it('9.6 class names skip empty values', () => {
    expect(cx('ui-button', false, undefined, 'ui-button--sm', null, '')).toBe(
      'ui-button ui-button--sm',
    );
  });

  it('9.12 an error ends with its code', () => {
    expect(messageWithCode("We couldn't save that.", 'SYNC-201')).toBe(
      "We couldn't save that. (SYNC-201)",
    );
  });

  it('9.6 the navigation keeps a section selected on its child pages', () => {
    expect(isCurrentPath('/app/stats', '/app/stats')).toBe(true);
    expect(isCurrentPath('/app/stats', '/app/stats/dsa')).toBe(true);
    expect(isCurrentPath('/app/stats/', '/app/stats')).toBe(true);
    expect(isCurrentPath('/app/stats', '/app/statsx')).toBe(false);
    expect(isCurrentPath('/app', '/app/stats', true)).toBe(false);
    expect(isCurrentPath('/app', '/app/', true)).toBe(true);
    expect(isCurrentPath('/', '/', true)).toBe(true);
  });

  it('the onboarding step dots (8.2, 9.6) mark done, current and to do, clamped to the steps', () => {
    expect(dotStates(4, 2)).toEqual(['done', 'current', 'todo', 'todo']);
    expect(dotStates(4, 1)).toEqual(['current', 'todo', 'todo', 'todo']);
    expect(dotStates(4, 9)).toEqual(['done', 'done', 'done', 'current']);
    expect(dotStates(3, 0)).toEqual(['current', 'todo', 'todo']);
    expect(dotStates(0, 1)).toEqual([]);
  });
});
