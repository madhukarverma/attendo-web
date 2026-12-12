import type { ReactNode } from 'react';

// The frame every auth screen shares: one h1 (9.3), a lead line, the form, then the links under
// it. A single column, 400 px at most, so the form reads the same on a phone and a desktop.

export interface AuthScreenProps {
  title: string;
  lead: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthScreen({ title, lead, children, footer }: AuthScreenProps) {
  return (
    // max-w-[25rem]: 400 px, a form column; the spacing scale stops at 64 px.
    <main id="main" className="mx-auto flex max-w-[25rem] flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-h1">{title}</h1>
        <p className="text-ink-2">{lead}</p>
      </header>
      {children}
      {footer !== undefined && <div className="flex flex-col gap-2 text-small">{footer}</div>}
    </main>
  );
}
