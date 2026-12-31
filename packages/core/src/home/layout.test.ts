import { describe, expect, it } from 'vitest';
import { cardsInOrder, moveCard, showCard, type CardLayout } from './layout';

// HOME-F-002: "Edit Home" on 6.6's default layout, of whose seven cards three exist.

const CARDS = ['attendance', 'next_class', 'exams'];
const LAYOUT: CardLayout<string> = {
  order: ['attendance', 'next_class', 'focus', 'checklist', 'board', 'reminders', 'exams'],
  hidden: [],
};
const shownOrder = (layout: CardLayout<string>) => cardsInOrder(layout, CARDS);

describe('HOME-F-002 the order of Home’s cards', () => {
  it('HOME-F-002 has only those that exist, and last what the layout doesn’t name', () => {
    expect(shownOrder(LAYOUT)).toEqual(CARDS);
    expect(cardsInOrder({ order: ['exams', 'board'] }, CARDS)).toEqual([
      'exams',
      'attendance',
      'next_class',
    ]);
  });

  it('HOME-F-002 a card goes past the next one that exists, and later cards keep their places', () => {
    const up = moveCard(LAYOUT, CARDS, 'exams', 'up');
    expect(shownOrder(up)).toEqual(['attendance', 'exams', 'next_class']);
    expect(up.order).toEqual([
      'attendance',
      'exams',
      'next_class',
      'focus',
      'checklist',
      'board',
      'reminders',
    ]);
    const down = moveCard(LAYOUT, CARDS, 'next_class', 'down');
    expect(shownOrder(down)).toEqual(['attendance', 'exams', 'next_class']);
    expect(down.order).toEqual([
      'attendance',
      'focus',
      'checklist',
      'board',
      'reminders',
      'exams',
      'next_class',
    ]);
  });

  it('HOME-F-002 the first can’t go up, nor the last down', () => {
    expect(moveCard(LAYOUT, CARDS, 'attendance', 'up')).toEqual(LAYOUT);
    expect(moveCard(LAYOUT, CARDS, 'exams', 'down')).toEqual(LAYOUT);
  });

  it('HOME-F-002 a card that the layout doesn’t name yet can move too', () => {
    const layout = { order: ['attendance'], hidden: [] };
    expect(moveCard(layout, CARDS, 'exams', 'up').order).toEqual([
      'attendance',
      'exams',
      'next_class',
    ]);
  });

  it('HOME-F-002 a hidden card keeps its place for when it is shown again', () => {
    const hidden = showCard(LAYOUT, 'next_class', false);
    expect(hidden).toEqual({ order: LAYOUT.order, hidden: ['next_class'] });
    expect(showCard(hidden, 'next_class', false)).toEqual(hidden);
    expect(showCard(hidden, 'next_class', true)).toEqual(LAYOUT);
  });
});
