import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { helpHref } from './copy';
import type { DeviceCopy } from './device-copy';

export interface DeviceErrorProps {
  copy: Pick<DeviceCopy, 'failed' | 'retry' | 'reportProblem'>;
  /** Asks again for what couldn't be loaded. */
  retry?: () => void;
}

/** What this device couldn't save or load (SYS-900, spec 9.12). */
export function DeviceError({ copy, retry }: DeviceErrorProps) {
  return (
    <ErrorNote
      announce
      message={copy.failed}
      code="SYS-900"
      report={{ href: helpHref('SYS-900'), label: copy.reportProblem }}
      action={
        retry && (
          <Button variant="secondary" onClick={retry}>
            {copy.retry}
          </Button>
        )
      }
    />
  );
}
