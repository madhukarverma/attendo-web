import { describe, expect, test } from 'vitest';
import {
  boardSummary,
  cardsInColumn,
  closeGaps,
  defaultBoardColumns,
  doneColumnIds,
  isCardOverdue,
  keyboardMoveTarget,
  moveAllCards,
  moveCard,
  moveCardToNextColumn,
  moveColumn,
  nextColumn,
  nextPosition,
  type BoardCard,
  type BoardColumn,
} from '../src/tasks/board';

const TODAY = '2026-09-15';

const columns: BoardColumn[] = [
  { id: 'done', title: 'Done', position: 2, isDone: true },
  { id: 'todo', title: 'To do', position: 0, isDone: false },
  { id: 'doing', title: 'Doing', position: 1, isDone: false },
];

function card(id: string, columnId: string, position: number, dueOn: string | null = null) {
  const row: BoardCard & { notes: string } = {
    id,
    columnId,
    title: id,
    dueOn,
    priority: 'none',
    position,
    notes: `notes for ${id}`,
  };
  return row;
}

const cards = [
  card('a', 'todo', 0),
  card('b', 'todo', 1),
  card('c', 'todo', 2),
  card('d', 'doing', 0),
];

function layout(rows: readonly BoardCard[]) {
  return Object.fromEntries(
    columns.map((column) => [column.id, cardsInColumn(rows, column.id).map((row) => row.id)]),
  );
}

function positions(rows: readonly BoardCard[]) {
  return rows.map((row) => `${row.id}:${row.columnId}:${String(row.position)}`);
}

describe('TSK-F-002 5.8 board columns', () => {
  test('TSK-F-002 5.8 a new board has To do, Doing and Done, with the last marked done', () => {
    expect(defaultBoardColumns({ todo: 'To do', doing: 'Doing', done: 'Done' })).toEqual([
      { title: 'To do', position: 0, isDone: false },
      { title: 'Doing', position: 1, isDone: false },
      { title: 'Done', position: 2, isDone: true },
    ]);
  });

  test('TSK-F-002 a new row goes after the highest position', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([{ position: 0 }, { position: 3 }])).toBe(4);
  });

  test('TSK-F-002 reordering a column renumbers every column', () => {
    const result = moveColumn(columns, 'done', 0);
    expect(result.all.map((column) => [column.id, column.position])).toEqual([
      ['done', 0],
      ['todo', 1],
      ['doing', 2],
    ]);
    expect(result.changed.map((column) => column.id).sort()).toEqual(['doing', 'done', 'todo']);
    expect(moveColumn(columns, 'missing', 0).changed).toEqual([]);
  });

  test('TSK-F-002 removing a row closes the gap in positions', () => {
    const result = closeGaps([card('x', 'todo', 0), card('y', 'todo', 2), card('z', 'todo', 5)]);
    expect(positions(result.all)).toEqual(['x:todo:0', 'y:todo:1', 'z:todo:2']);
    expect(result.changed.map((row) => row.id)).toEqual(['y', 'z']);
  });
});

describe('TSK-F-002 5.8 moving cards', () => {
  test('TSK-F-002 5.8 a move within a column renumbers it 0..n and keeps other fields', () => {
    const result = moveCard(cards, 'c', 'todo', 0);
    expect(layout(result.all)).toMatchObject({ todo: ['c', 'a', 'b'], doing: ['d'] });
    expect(positions(result.changed).sort()).toEqual(['a:todo:1', 'b:todo:2', 'c:todo:0']);
    expect(result.all.find((row) => row.id === 'c')?.notes).toBe('notes for c');
  });

  test('TSK-F-002 5.8 a move across columns renumbers the source and the target', () => {
    const result = moveCard(cards, 'a', 'doing', 1);
    expect(layout(result.all)).toMatchObject({ todo: ['b', 'c'], doing: ['d', 'a'] });
    expect(positions(result.changed).sort()).toEqual(['a:doing:1', 'b:todo:0', 'c:todo:1']);
  });

  test('TSK-F-002 5.8 the index is clamped to the column bounds', () => {
    expect(layout(moveCard(cards, 'a', 'doing', 99).all).doing).toEqual(['d', 'a']);
    expect(layout(moveCard(cards, 'd', 'todo', -5).all).todo).toEqual(['d', 'a', 'b', 'c']);
    expect(layout(moveCard(cards, 'd', 'todo', Number.NaN).all).todo).toEqual(['d', 'a', 'b', 'c']);
    expect(layout(moveCard(cards, 'a', 'todo', 2.7).all).todo).toEqual(['b', 'c', 'a']);
  });

  test('TSK-F-002 moving to the same place changes nothing', () => {
    expect(moveCard(cards, 'b', 'todo', 1).changed).toEqual([]);
    expect(moveCard(cards, 'missing', 'todo', 0)).toEqual({ all: cards, changed: [] });
  });

  test('TSK-F-002 5.8 "Next" moves the card to the end of the column to the right', () => {
    expect(nextColumn(columns, 'todo')?.id).toBe('doing');
    expect(nextColumn(columns, 'done')).toBeNull();
    expect(nextColumn(columns, 'missing')).toBeNull();
    const result = moveCardToNextColumn(cards, columns, 'b');
    expect(layout(result.all)).toMatchObject({ todo: ['a', 'c'], doing: ['d', 'b'] });
    const last = [card('z', 'done', 0)];
    expect(moveCardToNextColumn(last, columns, 'z').changed).toEqual([]);
    expect(moveCardToNextColumn(cards, columns, 'missing').changed).toEqual([]);
  });

  test('TSK-F-002 deleting a column can move its cards to the end of another', () => {
    const result = moveAllCards(cards, 'todo', 'doing');
    expect(layout(result.all)).toMatchObject({ todo: [], doing: ['d', 'a', 'b', 'c'] });
    expect(positions(result.changed).sort()).toEqual(['a:doing:1', 'b:doing:2', 'c:doing:3']);
    expect(moveAllCards(cards, 'todo', 'todo').changed).toEqual([]);
  });
});

describe('TSK-F-002 keyboard drag (Space, arrows, Space)', () => {
  test('TSK-F-002 up and down move within the column and stop at its ends', () => {
    expect(keyboardMoveTarget(cards, columns, 'b', 'up')).toEqual({ columnId: 'todo', index: 0 });
    expect(keyboardMoveTarget(cards, columns, 'b', 'down')).toEqual({
      columnId: 'todo',
      index: 2,
    });
    expect(keyboardMoveTarget(cards, columns, 'a', 'up')).toBeNull();
    expect(keyboardMoveTarget(cards, columns, 'c', 'down')).toBeNull();
  });

  test('TSK-F-002 left and right move to the neighbouring column at the same index, clamped', () => {
    expect(keyboardMoveTarget(cards, columns, 'c', 'right')).toEqual({
      columnId: 'doing',
      index: 1,
    });
    expect(keyboardMoveTarget(cards, columns, 'd', 'left')).toEqual({
      columnId: 'todo',
      index: 0,
    });
    expect(keyboardMoveTarget(cards, columns, 'd', 'right')).toEqual({
      columnId: 'done',
      index: 0,
    });
    expect(keyboardMoveTarget(cards, columns, 'a', 'left')).toBeNull();
  });

  test('TSK-F-002 an unknown card or column has nowhere to go', () => {
    expect(keyboardMoveTarget(cards, columns, 'missing', 'up')).toBeNull();
    const stray = [card('s', 'gone', 0)];
    expect(keyboardMoveTarget(stray, columns, 's', 'right')).toBeNull();
  });
});

describe('TSK-F-002 5.8 overdue and HOME-F-002 board card', () => {
  const done = doneColumnIds(columns);

  test('TSK-F-002 5.8 overdue needs a due date before today, outside a done column', () => {
    expect(isCardOverdue(card('x', 'todo', 0, '2026-09-14'), done, TODAY)).toBe(true);
    expect(isCardOverdue(card('x', 'todo', 0, TODAY), done, TODAY)).toBe(false);
    expect(isCardOverdue(card('x', 'done', 0, '2026-09-01'), done, TODAY)).toBe(false);
    expect(isCardOverdue(card('x', 'todo', 0, null), done, TODAY)).toBe(false);
  });

  test('HOME-F-002 the board card counts cards per column, open cards and overdue ones', () => {
    const rows = [
      card('a', 'todo', 0, '2026-09-10'),
      card('b', 'todo', 1),
      card('c', 'doing', 0, '2026-09-20'),
      card('d', 'done', 0, '2026-09-01'),
      card('stray', 'deleted-column', 0, '2026-09-01'),
    ];
    expect(boardSummary(columns, rows, TODAY)).toEqual({
      columns: [
        { id: 'todo', title: 'To do', isDone: false, count: 2 },
        { id: 'doing', title: 'Doing', isDone: false, count: 1 },
        { id: 'done', title: 'Done', isDone: true, count: 1 },
      ],
      open: 3,
      overdue: 1,
    });
  });
});
