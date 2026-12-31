import { EmptyState, type EmptyStateProps } from '@attendo/ui/components/empty-state';
import type { MascotProps } from '@attendo/ui/components/mascot';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import Link from 'next/link';
import { LinkLabel } from '../../../lib/link-status';
import type { NoSubjectsCopy } from './copy';

export interface NoSubjectsProps {
  copy: NoSubjectsCopy;
  /** The screen's own (9.7). */
  mascot: MascotProps['kind'];
  headingLevel: EmptyStateProps['headingLevel'];
}

/** Classes, the timetable and Home's attendance card, for a student without subjects (spec 9.12). */
export function NoSubjects({ copy, mascot, headingLevel }: NoSubjectsProps) {
  return (
    <EmptyState
      headingLevel={headingLevel}
      illustration={<MovingMascot kind={mascot} mood="neutral" />}
      title={copy.title}
      text={copy.text}
      action={
        <Link href="/app/settings/academics" className="ui-button ui-button--primary">
          <LinkLabel>{copy.action}</LinkLabel>
        </Link>
      }
    />
  );
}
