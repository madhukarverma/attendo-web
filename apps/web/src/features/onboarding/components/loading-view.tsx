import { Skeleton } from '@attendo/ui/components/skeleton';
import { Loading } from '../../../lib/loading';

// The onboarding page while the server reads what is saved (spec 9.12): blocks the size of the
// dots, heading and choices.

export interface LoadingViewProps {
  label: string;
  slowNote: string;
}

export function LoadingView({ label, slowNote }: LoadingViewProps) {
  return (
    <main id="main" className="mx-auto max-w-[35rem] px-4 py-12">
      <Loading
        label={label}
        slowNote={slowNote}
        className="flex flex-col gap-6"
        testId="onboarding-skeleton"
      >
        <Skeleton width="5rem" height="0.5rem" radius="var(--corner-4)" />
        <Skeleton width="60%" height="2.5rem" />
        <Skeleton height="1.5rem" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
      </Loading>
    </main>
  );
}
