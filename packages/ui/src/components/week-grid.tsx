'use client';
import type { CSSProperties } from 'react';
import { cx } from './helpers';
import { SegmentedControl } from './segmented-control';
import { inLanes, weekRows } from './week-rows';

// WeekGrid (TT-F-001): the week's classes by day and time of day, each a button. From 640 px every
// day has a column; on phones, where a class's words don't fit a fifth of the screen, one day shows
// at a time, with the days in a switch above it (Stage 3 clarification k). Both are in the page
// and the styles show one, so nothing jumps while the page starts.

export interface WeekClass {
  id: string;
  /** The subject's short name. */
  name: string;
  /** "10:00 AM to 10:50 AM". */
  time: string;
  room?: string | null;
  /** The subject's colour token, such as `var(--subject-2)`. */
  color: string;
  /** Minutes since midnight; `end` is after `start`. */
  start: number;
  end: number;
}

export interface WeekDay {
  /** What `onDay` is told, such as "1" for Monday. */
  value: string;
  short: string;
  name: string;
  classes: readonly WeekClass[];
}

export interface WeekGridProps {
  days: readonly WeekDay[];
  /** Today's `value`; none on a day that isn't in the grid. */
  today?: string;
  /** The day that phones show; the first, when this one isn't in the grid (any more). */
  day: string;
  onDay: (value: string) => void;
  /** Names the switch between days for screen readers. */
  dayLabel: string;
  /** What a day without classes says. */
  noClasses: string;
  /** "8 AM" for 8. */
  formatHour: (hour: number) => string;
  onPress: (id: string) => void;
  className?: string;
}

export function WeekGrid({
  days,
  today,
  day: asked,
  onDay,
  dayLabel,
  noClasses,
  formatHour,
  onPress,
  className,
}: WeekGridProps) {
  const shown = days.some(({ value }) => value === asked) ? asked : (days[0]?.value ?? asked);
  const rows = weekRows(days.flatMap(({ classes }) => classes));
  const columns = days.map((day) => ({ ...day, ...inLanes(day.classes) }));
  const style = {
    '--ui-week-rows': rows.template,
    // A day whose classes overlap is as much wider as they need.
    '--ui-week-columns': columns.map(({ lanes }) => `minmax(0, ${String(lanes)}fr)`).join(' '),
  };
  return (
    <div className={cx('ui-week', className)}>
      <SegmentedControl
        className="ui-week__switch"
        label={dayLabel}
        segments={days.map(({ value, short }) => ({
          value,
          label: short,
          today: value === today,
        }))}
        value={shown}
        onChange={onDay}
      />
      <div className="ui-week__grid" style={style as CSSProperties}>
        <div className="ui-week__hours" aria-hidden="true">
          {rows.hours.map((hour) => (
            <span key={hour} className="ui-week__hour" style={{ gridRow: rows.lineAt(hour * 60) }}>
              {formatHour(hour)}
            </span>
          ))}
        </div>
        {columns.map(({ value, short, name, placed, lanes }, index) => (
          <div
            key={value}
            className={cx(
              'ui-week__day',
              value === shown && 'ui-week__day--shown',
              value === today && 'ui-week__day--today',
            )}
            // After the hours' column.
            style={{ '--ui-week-column': String(index + 2) } as CSSProperties}
          >
            <h2
              className="ui-week__name"
              aria-label={name}
              aria-current={value === today ? 'date' : undefined}
            >
              <span>{short}</span>
            </h2>
            {placed.length === 0 ? (
              <p className="ui-week__none">{noClasses}</p>
            ) : (
              <ol
                className="ui-week__classes"
                style={{ '--ui-week-lanes': String(lanes) } as CSSProperties}
              >
                {placed.map(({ item, lane, alone }) => (
                  <li
                    key={item.id}
                    style={{
                      gridRow: `${String(rows.lineAt(item.start))} / ${String(rows.lineAt(item.end))}`,
                      gridColumn: alone ? '1 / -1' : lane + 1,
                    }}
                  >
                    <button
                      type="button"
                      className="ui-week__class"
                      // For the app to find it again after the week has changed.
                      data-class={item.id}
                      style={{ '--ui-subject': item.color } as CSSProperties}
                      onClick={() => {
                        onPress(item.id);
                      }}
                    >
                      <strong>{item.name}</strong> <span>{item.time}</span>{' '}
                      {item.room && <span>{item.room}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
