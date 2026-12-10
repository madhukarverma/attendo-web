// Spec 5.8 board rules (the Board tab, TSK-F-002) and the Home board card (HOME-F-002).
// Every function is generic over the row type, so callers keep their other columns (notes, sync
// fields) and get back only the rows whose position or column changed, ready to save.
import type { LocalDate } from './local-date';

export type CardPriority = 'none' | 'low' | 'medium' | 'high';

export interface BoardColumn {
  id: string;
  title: string;
  position: number;
  isDone: boolean;
}

export interface BoardCard {
  id: string;
  columnId: string;
  title: string;
  dueOn: LocalDate | null;
  priority: CardPriority;
  position: number;
}

export interface Reordered<T> {
  /** Every row, with new positions and columns applied, in the order given. */
  all: T[];
  /** Only the rows whose position or column changed. */
  changed: T[];
}

export interface ColumnDraft {
  title: string;
  position: number;
  isDone: boolean;
}

/** 5.8: a new board has "To do", "Doing" and "Done"; the last one is marked done. */
export function defaultBoardColumns(titles: {
  todo: string;
  doing: string;
  done: string;
}): ColumnDraft[] {
  return [
    { title: titles.todo, position: 0, isDone: false },
    { title: titles.doing, position: 1, isDone: false },
    { title: titles.done, position: 2, isDone: true },
  ];
}

function byPosition<T extends { id: string; position: number }>(a: T, b: T): number {
  return a.position - b.position || a.id.localeCompare(b.id);
}

export function sortColumns<C extends BoardColumn>(columns: readonly C[]): C[] {
  return [...columns].sort(byPosition);
}

export function cardsInColumn<T extends BoardCard>(cards: readonly T[], columnId: string): T[] {
  return cards.filter((card) => card.columnId === columnId).sort(byPosition);
}

/** The position for a row added at the end. */
export function nextPosition(rows: readonly { position: number }[]): number {
  return rows.reduce((max, row) => Math.max(max, row.position), -1) + 1;
}

function clampIndex(index: number, length: number): number {
  if (Number.isNaN(index)) return 0;
  return Math.min(Math.max(Math.trunc(index), 0), length);
}

function applyChanges<T extends { id: string }>(rows: readonly T[], updates: readonly T[]) {
  const byId = new Map(updates.map((row) => [row.id, row]));
  return rows.map((row) => byId.get(row.id) ?? row);
}

function renumbered<T extends { id: string; position: number }>(
  ordered: readonly T[],
  original: ReadonlyMap<string, T>,
  columnOf: (row: T) => string | undefined,
): T[] {
  const changed: T[] = [];
  ordered.forEach((row, position) => {
    const before = original.get(row.id);
    const next = { ...row, position };
    if (before?.position !== position || columnOf(before) !== columnOf(next)) changed.push(next);
  });
  return changed;
}

function cardColumn(card: BoardCard | undefined): string | undefined {
  return card?.columnId;
}

/**
 * 5.8 move: puts the card at `toIndex` in the target column (clamped to its bounds), then
 * renumbers positions 0..n in the source and target columns.
 */
export function moveCard<T extends BoardCard>(
  cards: readonly T[],
  cardId: string,
  toColumnId: string,
  toIndex: number,
): Reordered<T> {
  const card = cards.find((candidate) => candidate.id === cardId);
  if (card === undefined) return { all: [...cards], changed: [] };

  const original = new Map(cards.map((row) => [row.id, row]));
  const source = cardsInColumn(cards, card.columnId).filter((row) => row.id !== cardId);
  const target =
    toColumnId === card.columnId
      ? source
      : cardsInColumn(cards, toColumnId).filter((row) => row.id !== cardId);
  target.splice(clampIndex(toIndex, target.length), 0, { ...card, columnId: toColumnId });

  const changed = renumbered(target, original, cardColumn);
  if (toColumnId !== card.columnId) changed.push(...renumbered(source, original, cardColumn));
  return { all: applyChanges(cards, changed), changed };
}

export type MoveDirection = 'up' | 'down' | 'left' | 'right';

export interface CardSlot {
  columnId: string;
  index: number;
}

/**
 * TSK-F-002 keyboard drag: where an arrow key takes a picked-up card. Up and down move within
 * the column; left and right move to the neighbouring column at the same index (clamped).
 * Returns null when the card can't move that way.
 */
export function keyboardMoveTarget(
  cards: readonly BoardCard[],
  columns: readonly BoardColumn[],
  cardId: string,
  direction: MoveDirection,
): CardSlot | null {
  const card = cards.find((candidate) => candidate.id === cardId);
  if (card === undefined) return null;
  const column = cardsInColumn(cards, card.columnId);
  const index = column.findIndex((row) => row.id === cardId);

  if (direction === 'up') return index > 0 ? { columnId: card.columnId, index: index - 1 } : null;
  if (direction === 'down') {
    return index < column.length - 1 ? { columnId: card.columnId, index: index + 1 } : null;
  }

  const ordered = sortColumns(columns);
  const at = ordered.findIndex((row) => row.id === card.columnId);
  const neighbour = ordered[direction === 'left' ? at - 1 : at + 1];
  if (at === -1 || neighbour === undefined) return null;
  const length = cardsInColumn(cards, neighbour.id).length;
  return { columnId: neighbour.id, index: Math.min(index, length) };
}

/** 5.8 "Next": the column to the right of `columnId`, or null for the last one. */
export function nextColumn<C extends BoardColumn>(
  columns: readonly C[],
  columnId: string,
): C | null {
  const ordered = sortColumns(columns);
  const at = ordered.findIndex((column) => column.id === columnId);
  return at === -1 ? null : (ordered[at + 1] ?? null);
}

/** 5.8 "Next": moves the card to the end of the next column to the right. */
export function moveCardToNextColumn<T extends BoardCard>(
  cards: readonly T[],
  columns: readonly BoardColumn[],
  cardId: string,
): Reordered<T> {
  const card = cards.find((candidate) => candidate.id === cardId);
  const next = card === undefined ? null : nextColumn(columns, card.columnId);
  if (next === null) return { all: [...cards], changed: [] };
  return moveCard(cards, cardId, next.id, Number.MAX_SAFE_INTEGER);
}

/** TSK-F-002: deleting a column with cards can move them to the end of another column. */
export function moveAllCards<T extends BoardCard>(
  cards: readonly T[],
  fromColumnId: string,
  toColumnId: string,
): Reordered<T> {
  if (fromColumnId === toColumnId) return { all: [...cards], changed: [] };
  const original = new Map(cards.map((row) => [row.id, row]));
  const target = [
    ...cardsInColumn(cards, toColumnId),
    ...cardsInColumn(cards, fromColumnId).map((card) => ({ ...card, columnId: toColumnId })),
  ];
  const changed = renumbered(target, original, cardColumn);
  return { all: applyChanges(cards, changed), changed };
}

/** TSK-F-002: reorders a column, renumbering every column 0..n. */
export function moveColumn<C extends BoardColumn>(
  columns: readonly C[],
  columnId: string,
  toIndex: number,
): Reordered<C> {
  const column = columns.find((candidate) => candidate.id === columnId);
  if (column === undefined) return { all: [...columns], changed: [] };
  const original = new Map(columns.map((row) => [row.id, row]));
  const rest = sortColumns(columns).filter((row) => row.id !== columnId);
  rest.splice(clampIndex(toIndex, rest.length), 0, column);
  const changed = renumbered(rest, original, () => undefined);
  return { all: applyChanges(columns, changed), changed };
}

/** Renumbers what's left 0..n after a row is removed (soft deleted) from a column or board. */
export function closeGaps<T extends { id: string; position: number }>(
  rows: readonly T[],
): Reordered<T> {
  const original = new Map(rows.map((row) => [row.id, row]));
  const changed = renumbered([...rows].sort(byPosition), original, () => undefined);
  return { all: applyChanges(rows, changed), changed };
}

export function doneColumnIds(columns: readonly BoardColumn[]): ReadonlySet<string> {
  return new Set(columns.filter((column) => column.isDone).map((column) => column.id));
}

/**
 * 5.8 overdue: has a due date, the date is before today, and the card isn't in a done column.
 */
export function isCardOverdue(
  card: Pick<BoardCard, 'dueOn' | 'columnId'>,
  doneColumns: ReadonlySet<string>,
  today: LocalDate,
): boolean {
  return card.dueOn !== null && card.dueOn < today && !doneColumns.has(card.columnId);
}

export interface BoardSummary {
  columns: { id: string; title: string; isDone: boolean; count: number }[];
  /** Cards that aren't in a done column. */
  open: number;
  overdue: number;
}

/** HOME-F-002 Board card: cards per column, open cards and overdue cards. */
export function boardSummary(
  columns: readonly BoardColumn[],
  cards: readonly BoardCard[],
  today: LocalDate,
): BoardSummary {
  const done = doneColumnIds(columns);
  const summary = sortColumns(columns).map((column) => ({
    id: column.id,
    title: column.title,
    isDone: column.isDone,
    count: cards.filter((card) => card.columnId === column.id).length,
  }));
  const known = new Set(columns.map((column) => column.id));
  const placed = cards.filter((card) => known.has(card.columnId));
  return {
    columns: summary,
    open: placed.filter((card) => !done.has(card.columnId)).length,
    overdue: placed.filter((card) => isCardOverdue(card, done, today)).length,
  };
}
