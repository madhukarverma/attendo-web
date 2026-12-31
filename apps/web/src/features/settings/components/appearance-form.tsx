'use client';
import { resolveMotionMode, type MotionMode, type ThemeChoice } from '@attendo/ui';
import { Card } from '@attendo/ui/components/card';
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useId, useRef, useState } from 'react';
import { chooseMotion, chooseTheme } from '../../../lib/appearance/appearance';
import type { PreferenceChange } from '../../../lib/appearance/device-preferences';
import { useAppearance } from '../../../lib/appearance/use-appearance';
import { usePreferences } from '../../../lib/appearance/use-preferences';
import { useReducedMotion } from '../../../lib/appearance/use-reduced-motion';
import { DeviceError } from '../../../lib/device-error';
import { Loading } from '../../../lib/loading';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import type { AppearanceCopy } from '../copy';

// Settings › Appearance (SET-F-010, SET-F-030): the theme and the motion mode. A choice applies
// at once on this device (the stored copy, which the shell puts on <html>), then is saved to the
// user's preferences row through the sync engine and pushed, so the student's other devices
// follow. The controls wait until the page has that row (use-preferences.ts).

/** A segmented control's place. */
const CONTROL = {
  height: '44px',
  radius: 'var(--corner-full)',
  className: 'reveal-after-150ms',
} as const;

export function AppearanceForm({ copy }: { copy: AppearanceCopy }) {
  const copyHere = useAppearance();
  const preferences = usePreferences();
  const appearance = preferences.state === 'ready' ? copyHere : null;
  const waits = appearance === null && preferences.state !== 'failed';
  const reduced = useReducedMotion();
  const device = useDeviceSync();
  const [unsaved, setUnsaved] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const themeHint = useId();
  const motionHint = useId();

  async function save(change: PreferenceChange): Promise<void> {
    setUnsaved(false);
    try {
      const { savePreferences } = await import('../../../lib/appearance/device-preferences');
      await savePreferences(device.userId, change);
    } catch (error) {
      // Applied here already; only keeping it failed.
      reportLazily(error);
      setUnsaved(true);
    }
  }

  function pickTheme(theme: ThemeChoice): void {
    chooseTheme(theme);
    void save({ theme });
  }

  function pickMotion(motion: MotionMode): void {
    chooseMotion(motion);
    void save({ motion_mode: motion });
  }

  return (
    <>
      <Card as="section" aria-labelledby={`${themeHint}-title`} className="flex flex-col gap-3">
        <h2
          ref={title}
          id={`${themeHint}-title`}
          tabIndex={-1}
          className="text-h3 focus:outline-none"
        >
          {copy.theme.label}
        </h2>
        {appearance === null ? (
          waits && <Skeleton {...CONTROL} />
        ) : (
          <SegmentedControl<ThemeChoice>
            label={copy.theme.label}
            describedBy={themeHint}
            segments={[
              { value: 'light', label: copy.theme.light },
              { value: 'dark', label: copy.theme.dark },
              { value: 'system', label: copy.theme.system },
            ]}
            value={appearance.theme}
            onChange={pickTheme}
          />
        )}
        <p id={themeHint} className="text-ink-2">
          {copy.theme.hint}
        </p>
      </Card>
      <Card as="section" aria-labelledby={`${motionHint}-title`} className="flex flex-col gap-3">
        <h2 id={`${motionHint}-title`} className="text-h3">
          {copy.motion.label}
        </h2>
        {appearance === null ? (
          waits && <Skeleton {...CONTROL} />
        ) : (
          <SegmentedControl<MotionMode>
            label={copy.motion.label}
            describedBy={motionHint}
            segments={[
              { value: 'apple', label: copy.motion.apple },
              { value: 'none', label: copy.motion.none },
            ]}
            value={resolveMotionMode(appearance.motion, reduced)}
            onChange={pickMotion}
          />
        )}
        <div id={motionHint} className="flex flex-col gap-1 text-ink-2">
          <p>{copy.motion.hint}</p>
          {reduced && <p>{copy.motion.reduced}</p>}
        </div>
      </Card>
      {waits && (
        // Below both, so that nothing moves as the controls come.
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className="flex flex-col"
          testId="appearance-loading"
        >
          {null}
        </Loading>
      )}
      {preferences.state === 'failed' && (
        <DeviceError
          copy={copy}
          retry={() => {
            // The note goes, and its button with it.
            title.current?.focus();
            preferences.retry();
          }}
        />
      )}
      {unsaved && <DeviceError copy={copy} />}
    </>
  );
}
