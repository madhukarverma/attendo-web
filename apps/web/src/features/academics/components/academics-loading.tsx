import 'server-only';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { getTranslations } from 'next-intl/server';

// Settings › Academics while the server reads what is saved (spec 9.12): the page's heading and
// way back show at once; blocks the size of the card and the subjects appear after 150 ms, so a
// fast load doesn't flash, and "Still loading. Check your connection." after 10 seconds. The
// delays are CSS (globals.css), so this adds no JavaScript. A screen reader hears "Loading" once.

export async function AcademicsLoading() {
  const t = await getTranslations('common');
  return (
    <div aria-busy="true" className="flex flex-col gap-8">
      <p role="status" className="sr-only">
        {t('loading')}
      </p>
      <div className="reveal-after-150ms flex flex-col gap-8" data-testid="academics-skeleton">
        <Skeleton height="14rem" radius="var(--corner-16)" />
        <div className="flex flex-col gap-2">
          <Skeleton width="8rem" height="1.75rem" />
          <Skeleton height="3rem" radius="var(--corner-16)" />
          <Skeleton height="3rem" radius="var(--corner-16)" />
          <Skeleton height="3rem" radius="var(--corner-16)" />
        </div>
      </div>
      <p className="reveal-after-10s text-ink-2">{t('stillLoading')}</p>
    </div>
  );
}
