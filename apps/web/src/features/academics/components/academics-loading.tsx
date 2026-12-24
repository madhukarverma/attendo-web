import 'server-only';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { getTranslations } from 'next-intl/server';
import { Loading } from '../../../lib/loading';

// Settings › Academics while the server reads what is saved (spec 9.12): the page's heading and
// way back show at once, then blocks the size of the card and the subjects.

export async function AcademicsLoading() {
  const t = await getTranslations('common');
  return (
    <Loading
      label={t('loading')}
      slowNote={t('stillLoading')}
      className="flex flex-col gap-8"
      testId="academics-skeleton"
    >
      <Skeleton height="14rem" radius="var(--corner-16)" />
      <div className="flex flex-col gap-2">
        <Skeleton width="8rem" height="1.75rem" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
      </div>
    </Loading>
  );
}
