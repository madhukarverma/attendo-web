'use client';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { dayTint, DayMark, type DayKind, type DayTint } from './day-kind';
import { cx } from './helpers';

// MonthGrid (CAL-F-001): a month of days to press, tinted and marked by what is on them. The chosen
// day is filled and today has a ring, as on the strip of days (8.4).
//
// It is one stop for the Tab key: the chosen day, else today, else the first. From there the keys
// are those of a date grid (WAI-ARIA Authoring Practices): the arrows go by a day or a week, Home
// and End to the ends of the week, Page Up and Page Down by a month, Enter and Space choose. A step
// past the month's end asks for the next one, and the focus lands on the day the step was for.

export interface MonthDay {
  /** What `onChoose` is told: the date. */
  date: string;
  /** The day of the month, "5". */
  day: string;
  /** All of it for a screen reader: the date, and what is on it. */
  label: string;
  tint?: DayTint | null;
  /** The kinds on it, the most important first. The first three are drawn, each once; the label
   *  names all that is on the day. */
  marks?: readonly DayKind[];
}

export interface MonthGridProps {
  /** Names the grid for screen readers: the month. */
  label: string;
  /** The columns' heads, Monday first. */
  weekdays: readonly { short: string; name: string }[];
  /** Weeks of seven, with null where a day belongs to another month. */
  weeks: readonly (readonly (MonthDay | null)[])[];
  chosen: string | null;
  today: string;
  onChoose: (date: string) => void;
  /** The keyboard leaves the month: show the one before (-1) or after it (1), in the same press.
   *  With a transition or a new page, the next key would still find the old month here. */
  onTurn: (by: -1 | 1) => void;
  className?: string;
}

const MARKS_SHOWN = 3;

const STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

export function MonthGrid({
  label,
  weekdays,
  weeks,
  chosen,
  today,
  onChoose,
  onTurn,
  className,
}: MonthGridProps) {
  const table = useRef<HTMLTableElement>(null);
  /** The day the keyboard is on, while the focus is in here. */
  const [at, setAt] = useState<string | null>(null);
  /** Where the focus lands in the month that `onTurn` asked for, by that month's length. */
  const landing = useRef<((length: number) => number) | null>(null);

  const days = weeks.flat().filter((day) => day !== null);
  const find = (date: string | null) => days.findIndex((day) => day.date === date);
  const stop = [find(at), find(chosen), find(today), 0].find((place) => place >= 0);

  function focusOn(place: number) {
    table.current?.querySelectorAll('button')[place]?.focus();
  }

  const month = days[0]?.date;
  useLayoutEffect(() => {
    const buttons = table.current?.querySelectorAll('button') ?? [];
    if (landing.current) buttons[landing.current(buttons.length)]?.focus();
    landing.current = null;
  }, [month]);

  function turn(by: -1 | 1, land: (length: number) => number) {
    landing.current = land;
    onTurn(by);
  }

  function onKeyDown(event: KeyboardEvent, from: number) {
    // With one of these it is the browser's: Alt and the left arrow go back.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const last = days.length - 1;
    const column = ((weeks[0]?.findIndex((day) => day !== null) ?? 0) + from) % 7;
    const step = STEPS[event.key];
    if (step !== undefined) {
      const to = from + step;
      if (to < 0) turn(-1, (length) => length + to);
      else if (to > last) turn(1, () => to - days.length);
      else focusOn(to);
    } else if (event.key === 'Home') focusOn(Math.max(from - column, 0));
    else if (event.key === 'End') focusOn(Math.min(from + 6 - column, last));
    else if (event.key === 'PageUp') turn(-1, (length) => Math.min(from, length - 1));
    else if (event.key === 'PageDown') turn(1, (length) => Math.min(from, length - 1));
    else return;
    event.preventDefault();
  }

  return (
    <table
      ref={table}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- The date grid of the WAI-ARIA Authoring Practices is a table with this role.
      role="grid"
      aria-label={label}
      className={cx('ui-month', className)}
      onBlur={({ currentTarget, relatedTarget }) => {
        if (currentTarget.contains(relatedTarget)) return;
        setAt(null);
        landing.current = null;
      }}
    >
      <thead>
        <tr>
          {weekdays.map(({ short, name }) => (
            <th key={name} scope="col" abbr={name}>
              {short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week, row) => (
          <tr key={week.find((day) => day !== null)?.date ?? row}>
            {week.map((day, column) => {
              if (day === null) return <td key={column} />;
              const place = days.indexOf(day);
              const isChosen = day.date === chosen;
              return (
                <td key={column} aria-selected={isChosen ? true : undefined}>
                  <button
                    type="button"
                    className={cx(
                      'ui-month__day',
                      day.tint && dayTint(day.tint),
                      day.date === today && 'ui-month__day--today',
                      isChosen && 'ui-month__day--chosen',
                    )}
                    aria-label={day.label}
                    aria-current={day.date === today ? 'date' : undefined}
                    // The cell's aria-selected isn't always said when the focus is in the cell.
                    aria-pressed={isChosen ? true : undefined}
                    tabIndex={place === stop ? 0 : -1}
                    onFocus={() => {
                      setAt(day.date);
                    }}
                    onKeyDown={(event) => {
                      onKeyDown(event, place);
                    }}
                    onClick={() => {
                      onChoose(day.date);
                    }}
                  >
                    {day.day}
                    <span className="ui-month__marks">
                      {[...new Set(day.marks)].slice(0, MARKS_SHOWN).map((kind) => (
                        <DayMark key={kind} kind={kind} />
                      ))}
                    </span>
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
