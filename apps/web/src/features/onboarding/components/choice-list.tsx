import type { ReactNode } from 'react';

// One choice of several (9.6, 9.9): native radio buttons in a fieldset, each a 48 px row whose
// whole label selects it, so the keyboard and screen readers get the usual radio group.

interface ChoiceItem {
  value: string;
  label: string;
  hint?: string;
}

export interface ChoiceListProps {
  legend: ReactNode;
  name: string;
  items: readonly ChoiceItem[];
  value: string | null;
  onChange: (value: string) => void;
}

export function ChoiceList({ legend, name, items, value, onChange }: ChoiceListProps) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-small font-semibold">{legend}</legend>
      {items.map((item) => (
        <label
          key={item.value}
          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-16 border border-line px-4 py-2"
        >
          <input
            type="radio"
            name={name}
            value={item.value}
            checked={value === item.value}
            onChange={() => {
              onChange(item.value);
            }}
            className="size-6 shrink-0 cursor-pointer accent-ink"
          />
          <span className="flex flex-col">
            <span>{item.label}</span>
            {item.hint !== undefined && <span className="text-small text-ink-2">{item.hint}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
