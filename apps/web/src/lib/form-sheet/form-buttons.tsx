import { Button } from '@attendo/ui/components/button';
import type { ReactNode } from 'react';
import type { SheetCopy } from './copy';

export interface FormButtonsProps {
  copy: Pick<SheetCopy, 'save' | 'cancel'>;
  /** The save is on its way. */
  pending: boolean;
  onCancel: () => void;
  /** What else the form can do, such as "Delete": at the row's other end, below on a phone. */
  children?: ReactNode;
}

/** The last row of a form that saves on this device (8.4, 8.5). */
export function FormButtons({ copy, pending, onCancel, children }: FormButtonsProps) {
  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      {children !== undefined && <div className="flex flex-col sm:mr-auto">{children}</div>}
      <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
        {copy.cancel}
      </Button>
      <Button type="submit" loading={pending}>
        {copy.save}
      </Button>
    </div>
  );
}
