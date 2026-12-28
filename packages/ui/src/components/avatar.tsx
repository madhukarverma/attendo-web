import type { ReactNode } from 'react';

// Avatar (spec 8.3): a circle that stands for somebody, with the first letter of their name. Only a
// picture: the button or the text it belongs to says who it is.

export function Avatar({ children }: { children: ReactNode }) {
  return (
    <span className="ui-avatar" aria-hidden="true">
      {children}
    </span>
  );
}
