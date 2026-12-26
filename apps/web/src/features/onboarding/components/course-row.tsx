import type { CourseOption } from '@attendo/core';

export interface CourseRowProps {
  course: CourseOption;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** A course to tick (ONB-F-003, 8.4): a 48 px row whose whole label takes the press. */
export function CourseRow({ course, checked, onChange }: CourseRowProps) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-16 border border-line px-4 py-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          onChange(event.currentTarget.checked);
        }}
        className="size-6 shrink-0 cursor-pointer accent-ink"
      />
      <span>
        {course.code} {course.name}
        <span className="block text-small text-ink-2">{course.shortName}</span>
      </span>
    </label>
  );
}
