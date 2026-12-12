import { WarningCircleIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { cx, messageWithCode } from './helpers';

// ErrorNote (spec 9.6, 9.12): in place of what failed, never a blank screen. --bad at 12% behind
// --ink text, radius 16, a warning icon, the message ending with its code, a "Report this
// problem" link and, where it makes sense, a retry action.

export interface ErrorNoteProps {
  message: string;
  code: string;
  /** The link to report the problem, with the app's label. */
  report?: { href: string; label: string };
  /** A retry button or another action. */
  action?: ReactNode;
  /** Announce the note when it appears (role="alert"); off for notes shown with the page. */
  announce?: boolean;
  className?: string;
}

export function ErrorNote({
  message,
  code,
  report,
  action,
  announce = false,
  className,
}: ErrorNoteProps) {
  return (
    <div className={cx('ui-error-note', className)} role={announce ? 'alert' : undefined}>
      <WarningCircleIcon className="ui-error-note__icon" size={24} weight="bold" aria-hidden />
      <div className="ui-error-note__body">
        <p className="ui-error-note__message">{messageWithCode(message, code)}</p>
        {(report !== undefined || action !== undefined) && (
          <div className="ui-error-note__actions">
            {action}
            {report !== undefined && (
              <a className="ui-error-note__report" href={report.href}>
                {report.label}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
