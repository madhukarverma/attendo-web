'use client';
import type { HomeLayout } from '@attendo/db';
import { Button } from '@attendo/ui/components/button';
import { useRef, useState } from 'react';
import { saveHomeLayout } from '../../../lib/appearance/home-layout';
import { useHomeLayoutToEdit } from '../../../lib/appearance/use-home-layout';
import { SheetNotes } from '../../../lib/form-sheet/sheet-notes';
import { useFormSheet } from '../../../lib/form-sheet/use-form-sheet';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import type { EditHomeCopy, NamedCard } from './home-copy';

// "Edit Home" (HOME-F-002): below the cards, a button and its sheet, where the student shows, hides
// and orders them. Each press is in force at once, as in Settings › Appearance, and saved to their
// preferences, so Home looks the same on their other devices.

/** The sheet comes with Motion, so it loads the first time (PERF-N-007). */
function loadSheet() {
  return import('./edit-home-sheet');
}

export interface EditHomeProps {
  copy: EditHomeCopy;
  /** The cards that exist. */
  cards: readonly NamedCard[];
}

export function EditHome({ copy, cards }: EditHomeProps) {
  const { userId } = useDeviceSync();
  const layout = useHomeLayoutToEdit();
  const [failed, setFailed] = useState<'form' | null>(null);
  const changes = {
    failed,
    status: '',
    forget() {
      setFailed(null);
    },
  };
  const sheet = useFormSheet(loadSheet, changes);
  const button = useRef<HTMLButtonElement>(null);
  const latest = useRef<HomeLayout>(null);
  // Not known yet: a change would be saved over what the student has on their other devices.
  if (layout === null) return null;

  function change(next: HomeLayout) {
    changes.forget();
    latest.current = next;
    saveHomeLayout(userId, next).catch((error: unknown) => {
      reportLazily(error);
      // A later one holds all that this one changed.
      if (latest.current === next) setFailed('form');
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <Button
        ref={button}
        variant="ghost"
        className="self-center"
        loading={sheet.open && sheet.part.state === 'loading'}
        onClick={sheet.show}
      >
        {copy.open}
      </Button>
      <SheetNotes
        copy={copy}
        changes={changes}
        sheet={sheet}
        onRetry={() => {
          button.current?.focus();
          sheet.show();
        }}
      />
      {sheet.part.state === 'ready' && (
        <sheet.part.value.FormSheet copy={copy} title={copy.open} sheet={sheet} opener={button}>
          <sheet.part.value.CardList
            copy={copy}
            cards={cards}
            layout={layout}
            failed={sheet.failed}
            onChange={change}
          />
        </sheet.part.value.FormSheet>
      )}
    </div>
  );
}
