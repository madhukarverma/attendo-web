import { Skeleton } from '@attendo/ui/components/skeleton';

// The onboarding page while the server reads what is saved (spec 9.12): blocks the size of the
// dots, heading and choices appear after 150 ms, so a fast load doesn't flash, and the note
// "Still loading. Check your connection." after 10 seconds. The delays are CSS (globals.css), so
// this view adds no JavaScript to the page. The page says it's busy (aria-busy), and a screen
// reader hears "Loading" once.

export interface LoadingViewProps {
  label: string;
  slowNote: string;
}

export function LoadingView({ label, slowNote }: LoadingViewProps) {
  return (
    <main
      id="main"
      aria-busy="true"
      className="mx-auto flex max-w-[35rem] flex-col gap-6 px-4 py-12"
    >
      <p role="status" className="sr-only">
        {label}
      </p>
      <div className="reveal-after-150ms flex flex-col gap-6" data-testid="onboarding-skeleton">
        <Skeleton width="5rem" height="0.5rem" radius="var(--corner-4)" />
        <Skeleton width="60%" height="2.5rem" />
        <Skeleton height="1.5rem" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
        <Skeleton height="3rem" radius="var(--corner-16)" />
      </div>
      <p className="reveal-after-10s text-ink-2">{slowNote}</p>
    </main>
  );
}
