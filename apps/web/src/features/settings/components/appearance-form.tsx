'use client';
import { resolveMotionMode, type MotionMode, type ThemeChoice } from '@attendo/ui';
import { Card } from '@attendo/ui/components/card';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useId, useState } from 'react';
import { chooseMotion, chooseTheme } from '../../../lib/appearance/appearance';
import type { PreferenceChange } from '../../../lib/appearance/device-preferences';
import { useAppearance } from '../../../lib/appearance/use-appearance';
import { useReducedMotion } from '../../../lib/appearance/use-reduced-motion';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { helpHref, type AppearanceCopy } from '../copy';

// Settings › Appearance (SET-F-010, SET-F-030): the theme and the motion mode. A choice applies
// at once on this device (the stored copy, which the shell puts on <html>), then is saved to the
// user's preferences row through the sync engine and pushed, so the student's other devices
// follow. The controls wait for the stored copy, so they never slide from a default on load.

function report(error: unknown): void {
  void import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

export function AppearanceForm({ copy }: { copy: AppearanceCopy }) {
  const appearance = useAppearance();
  const reduced = useReducedMotion();
  const device = useDeviceSync();
  const [failed, setFailed] = useState(false);
  const themeHint = useId();
  const motionHint = useId();

  async function save(change: PreferenceChange): Promise<void> {
    setFailed(false);
    try {
      const { savePreferences } = await import('../../../lib/appearance/device-preferences');
      await savePreferences(device.userId, change);
      device.sync();
    } catch (error) {
      // Applied here already; only keeping it failed.
      report(error);
      setFailed(true);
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
        <h2 id={`${themeHint}-title`} className="text-h3">
          {copy.theme.label}
        </h2>
        {appearance === null ? (
          <Skeleton height="44px" radius="var(--corner-full)" />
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
          <Skeleton height="44px" radius="var(--corner-full)" />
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
      {failed && (
        <ErrorNote
          announce
          message={copy.errors['SYS-900']}
          code="SYS-900"
          report={{ href: helpHref('SYS-900'), label: copy.reportProblem }}
        />
      )}
    </>
  );
}
